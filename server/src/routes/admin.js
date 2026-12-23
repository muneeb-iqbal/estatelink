import { Router } from 'express';
import mongoose from 'mongoose';
import {
  APPROVAL_STATUSES, Listing, LISTING_STATUSES, PUBLIC_APPROVAL_FILTER, serializeListing,
} from '../models/Listing.js';
import { User } from '../models/User.js';
import { requireAdmin } from '../utils/auth.js';
import { deleteOwnedUploads } from '../utils/files.js';
import { asyncRoute, HttpError } from '../utils/http.js';

const router = Router();
router.use(requireAdmin);

router.get('/summary', asyncRoute(async (_req, res) => {
  const [users, listings, rent, sale, offers, pendingApprovals, approved, rejected, statusCounts] = await Promise.all([
    User.countDocuments(),
    Listing.countDocuments(),
    Listing.countDocuments({ type: 'rent' }),
    Listing.countDocuments({ type: 'sale' }),
    Listing.countDocuments({ offer: true }),
    Listing.countDocuments({ approvalStatus: 'pending' }),
    // Legacy listings without the field count as approved.
    Listing.countDocuments(PUBLIC_APPROVAL_FILTER),
    Listing.countDocuments({ approvalStatus: 'rejected' }),
    Promise.all(LISTING_STATUSES.map(async (status) => [
      status, await Listing.countDocuments({ status }),
    ])),
  ]);
  res.json({
    users, listings, rent, sale, offers, pendingApprovals,
    byApproval: { pending: pendingApprovals, approved, rejected },
    byStatus: Object.fromEntries(statusCounts),
  });
}));

router.get('/users', asyncRoute(async (_req, res) => {
  const users = await User.find().sort({ createdAt: -1 }).limit(500);
  res.json({
    users: users.map((user) => ({
      ...user.toPublic(),
      favouritesCount: (user.favourites || []).length,
    })),
  });
}));

router.get('/listings', asyncRoute(async (_req, res) => {
  const listings = await Listing.find()
    .populate('owner', 'name email contactPhone')
    .sort({ createdAt: -1 })
    .limit(500);
  res.json({ listings: listings.map((item) => serializeListing(item)) });
}));

// The only way approvalStatus changes after creation. requireAdmin is
// applied to the whole router above, so sellers cannot approve themselves.
router.patch('/listings/:id/approval', asyncRoute(async (req, res) => {
  const approvalStatus = String(req.body?.approvalStatus || '');
  if (!['approved', 'rejected'].includes(approvalStatus)) {
    throw new HttpError(400, `Approval must be one of: ${APPROVAL_STATUSES.filter((v) => v !== 'pending').join(', ')}.`);
  }
  if (!mongoose.isValidObjectId(req.params.id)) throw new HttpError(404, 'Listing not found.');
  const listing = await Listing.findById(req.params.id)
    .populate('owner', 'name email contactPhone');
  if (!listing) throw new HttpError(404, 'Listing not found.');
  listing.approvalStatus = approvalStatus;
  await listing.save();
  res.json({
    listing: serializeListing(listing, { includeOwnerContact: true }),
  });
}));

router.delete('/users/:id', asyncRoute(async (req, res) => {
  if (req.params.id === req.user._id.toString()) {
    throw new HttpError(400, 'You cannot delete your own admin account here.');
  }
  if (!mongoose.isValidObjectId(req.params.id)) throw new HttpError(404, 'User not found.');
  const target = await User.findById(req.params.id);
  if (!target) throw new HttpError(404, 'User not found.');
  const owned = await Listing.find({ owner: req.params.id }).select('_id images');
  const ownedIds = owned.map((item) => item._id);
  await deleteOwnedUploads(owned.flatMap((item) => item.images));
  if (target.avatarUrl) await deleteOwnedUploads([target.avatarUrl]);
  await Listing.deleteMany({ owner: req.params.id });
  await User.updateMany({ favourites: { $in: ownedIds } }, { $pull: { favourites: { $in: ownedIds } } });
  await User.findByIdAndDelete(req.params.id);
  res.json({ ok: true });
}));

export default router;
