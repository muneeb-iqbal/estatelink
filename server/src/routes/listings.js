import { Router } from 'express';
import mongoose from 'mongoose';
import {
  Listing, LISTING_STATUSES, PUBLIC_APPROVAL_FILTER,
  effectiveApprovalStatus, isApproved, serializeListing,
} from '../models/Listing.js';
import { User } from '../models/User.js';
import { requireAuth } from '../utils/auth.js';
import { deleteOwnedUploads } from '../utils/files.js';
import { asyncRoute, cleanString, escapeRegex, HttpError } from '../utils/http.js';

const router = Router();

function bool(value) {
  if (value === true || value === 'true') return true;
  if (value === false || value === 'false') return false;
  return undefined;
}

function favouriteIdsOf(req) {
  return req.user ? (req.user.favourites || []).map((id) => id.toString()) : null;
}

function parseListing(body) {
  // NOTE: approvalStatus is deliberately never read from the request body.
  // A non-admin client cannot self-approve by sending approvalStatus in a
  // create/edit payload; only PATCH /api/admin/listings/:id/approval sets it.
  const data = {
    title: cleanString(body.title, 'Title', { min: 4, max: 100 }),
    description: cleanString(body.description, 'Description', { min: 12, max: 3000 }),
    address: cleanString(body.address, 'Address', { min: 4, max: 180 }),
    city: cleanString(body.city, 'City', { min: 2, max: 60 }),
    price: Number(body.price),
    discountPrice: body.discountPrice ? Number(body.discountPrice) : null,
    offer: Boolean(bool(body.offer)),
    type: body.type,
    bedrooms: Number(body.bedrooms),
    bathrooms: Number(body.bathrooms),
    areaMarla: body.areaMarla ? Number(body.areaMarla) : null,
    furnished: Boolean(bool(body.furnished)),
    parking: Boolean(bool(body.parking)),
    status: body.status || 'available',
    images: Array.isArray(body.images) ? body.images.map((src) => String(src).slice(0, 300)) : [],
  };
  if (!['rent', 'sale'].includes(data.type)) throw new HttpError(400, 'Type must be rent or sale.');
  if (!LISTING_STATUSES.includes(data.status)) {
    throw new HttpError(400, `Status must be one of: ${LISTING_STATUSES.join(', ')}.`);
  }
  if (!Number.isFinite(data.price) || data.price < 1 || data.price > 1_000_000_000_000) {
    throw new HttpError(400, 'Enter a valid price.');
  }
  if (data.offer && (!data.discountPrice || data.discountPrice >= data.price)) {
    throw new HttpError(400, 'Offer price must be lower than the regular price.');
  }
  if (!data.offer) data.discountPrice = null;
  for (const field of ['bedrooms', 'bathrooms']) {
    if (!Number.isInteger(data[field]) || data[field] < 0 || data[field] > 30) {
      throw new HttpError(400, `${field} must be a whole number from 0 to 30.`);
    }
  }
  if (data.areaMarla !== null
    && (!Number.isFinite(data.areaMarla) || data.areaMarla < 0 || data.areaMarla > 10000)) {
    throw new HttpError(400, 'Area must be a valid number of marla.');
  }
  if (data.images.length < 1 || data.images.length > 6) {
    throw new HttpError(400, 'Add between 1 and 6 images.');
  }
  if (new Set(data.images).size !== data.images.length) {
    throw new HttpError(400, 'The same image was added more than once.');
  }
  if (data.images.some((src) => !/^\/(seed|uploads)\/[\w.-]+$/.test(src))) {
    throw new HttpError(400, 'Images must be uploaded to EstateLink first.');
  }
  return data;
}

async function findListing(id) {
  if (!mongoose.isValidObjectId(id)) throw new HttpError(404, 'Listing not found.');
  const listing = await Listing.findById(id).populate('owner', 'name email contactPhone');
  if (!listing) throw new HttpError(404, 'Listing not found.');
  return listing;
}

function ownerIdOf(listing) {
  return listing.owner._id ? listing.owner._id.toString() : listing.owner.toString();
}

// Pending/rejected listings are visible only to their owner and to admins.
// Everyone else gets a 404 so the listing's existence is not leaked.
function canView(req, listing) {
  if (isApproved(listing)) return true;
  if (!req.user) return false;
  return req.user.role === 'admin' || ownerIdOf(listing) === req.user._id.toString();
}

function assertCanManage(req, listing, action) {
  if (ownerIdOf(listing) !== req.user._id.toString() && req.user.role !== 'admin') {
    throw new HttpError(403, `You can only ${action} your own listings.`);
  }
}

router.get('/', asyncRoute(async (req, res) => {
  // Public browse/search/home: approved listings only (legacy listings
  // without the field count as approved).
  const filter = { $and: [PUBLIC_APPROVAL_FILTER] };
  const keyword = String(req.query.q || '').trim().slice(0, 100);
  if (keyword) {
    const pattern = new RegExp(escapeRegex(keyword), 'i');
    filter.$and.push({ $or: [{ title: pattern }, { address: pattern }, { city: pattern }] });
  }
  if (['rent', 'sale'].includes(req.query.type)) filter.type = req.query.type;
  if (LISTING_STATUSES.includes(req.query.status)) filter.status = req.query.status;
  for (const field of ['offer', 'furnished', 'parking']) {
    const value = bool(req.query[field]);
    if (value !== undefined) filter[field] = value;
  }
  const minPrice = Number(req.query.minPrice);
  const maxPrice = Number(req.query.maxPrice);
  if (Number.isFinite(minPrice) && minPrice > 0) filter.price = { ...(filter.price || {}), $gte: minPrice };
  if (Number.isFinite(maxPrice) && maxPrice > 0) filter.price = { ...(filter.price || {}), $lte: maxPrice };
  const minBedrooms = Number(req.query.minBedrooms);
  if (Number.isInteger(minBedrooms) && minBedrooms > 0 && minBedrooms <= 30) {
    filter.bedrooms = { $gte: minBedrooms };
  }

  const sortMap = {
    newest: { createdAt: -1 },
    oldest: { createdAt: 1 },
    priceAsc: { price: 1 },
    priceDesc: { price: -1 },
  };
  const page = Math.min(1000, Math.max(1, Number(req.query.page) || 1));
  const limit = Math.min(24, Math.max(1, Number(req.query.limit) || 9));
  const favouriteIds = favouriteIdsOf(req);
  const [total, listings] = await Promise.all([
    Listing.countDocuments(filter),
    Listing.find(filter)
      .populate('owner', 'name email contactPhone')
      .sort(sortMap[req.query.sort] || sortMap.newest)
      .skip((page - 1) * limit)
      .limit(limit),
  ]);
  res.json({
    listings: listings.map((item) => serializeListing(item, { favouriteIds })),
    page,
    limit,
    total,
    pages: Math.max(1, Math.ceil(total / limit)),
  });
}));

router.get('/mine', requireAuth, asyncRoute(async (req, res) => {
  const listings = await Listing.find({ owner: req.user._id })
    .populate('owner', 'name email contactPhone')
    .sort({ createdAt: -1 });
  res.json({
    listings: listings.map((item) => serializeListing(item, { favouriteIds: favouriteIdsOf(req) })),
  });
}));

// Saved homes for the signed-in user (favourites are always taken from the
// JWT session user, never from a user id supplied by the client).
router.get('/favourites', requireAuth, asyncRoute(async (req, res) => {
  const ids = req.user.favourites || [];
  // A saved home that goes back to pending (owner edit) disappears from
  // favourites until it is approved again.
  const listings = await Listing.find({ _id: { $in: ids }, ...PUBLIC_APPROVAL_FILTER })
    .populate('owner', 'name email contactPhone')
    .sort({ createdAt: -1 });
  res.json({
    listings: listings.map((item) => serializeListing(item, { favouriteIds: favouriteIdsOf(req) })),
    favouriteIds: favouriteIdsOf(req),
  });
}));

router.get('/:id', asyncRoute(async (req, res) => {
  const listing = await findListing(req.params.id);
  if (!canView(req, listing)) throw new HttpError(404, 'Listing not found.');
  res.json({
    listing: serializeListing(listing, {
      includeOwnerContact: Boolean(req.user),
      favouriteIds: favouriteIdsOf(req),
    }),
    contactVisible: Boolean(req.user),
  });
}));

router.post('/', requireAuth, asyncRoute(async (req, res) => {
  // New listings wait for admin approval; an admin's own listing is
  // approved immediately. Any approvalStatus in the body is ignored.
  const approvalStatus = req.user.role === 'admin' ? 'approved' : 'pending';
  const listing = await Listing.create({
    ...parseListing(req.body), owner: req.user._id, approvalStatus,
  });
  await listing.populate('owner', 'name email contactPhone');
  res.status(201).json({
    listing: serializeListing(listing, { includeOwnerContact: true, favouriteIds: favouriteIdsOf(req) }),
  });
}));

// Save / unsave a home. Only the signed-in user's own favourites list changes.
router.post('/:id/favourite', requireAuth, asyncRoute(async (req, res) => {
  const listing = await findListing(req.params.id);
  const user = await User.findById(req.user._id);
  const already = (user.favourites || []).some((id) => id.toString() === listing._id.toString());
  // Cannot save a listing you cannot see (unsaving an already-saved home
  // that later went back to pending stays allowed).
  if (!already && !canView(req, listing)) throw new HttpError(404, 'Listing not found.');
  if (already) {
    user.favourites = user.favourites.filter((id) => id.toString() !== listing._id.toString());
  } else {
    if (user.favourites.length >= 200) {
      throw new HttpError(400, 'You have saved the maximum of 200 homes.');
    }
    user.favourites.push(listing._id);
  }
  await user.save();
  res.json({
    isFavourite: !already,
    favouriteIds: user.favourites.map((id) => id.toString()),
  });
}));

// Owner (or admin) changes availability: available / reserved / sold / rented.
// This never touches approvalStatus, so it cannot be used to self-approve.
router.patch('/:id/status', requireAuth, asyncRoute(async (req, res) => {
  const listing = await findListing(req.params.id);
  assertCanManage(req, listing, 'change the status of');
  const status = String(req.body?.status || '');
  if (!LISTING_STATUSES.includes(status)) {
    throw new HttpError(400, `Status must be one of: ${LISTING_STATUSES.join(', ')}.`);
  }
  listing.status = status;
  await listing.save();
  res.json({
    listing: serializeListing(listing, { includeOwnerContact: true, favouriteIds: favouriteIdsOf(req) }),
  });
}));

router.patch('/:id', requireAuth, asyncRoute(async (req, res) => {
  const listing = await findListing(req.params.id);
  assertCanManage(req, listing, 'edit');
  const oldImages = [...listing.images];
  Object.assign(listing, parseListing(req.body));
  // An owner edit sends the listing back for admin approval; an admin edit
  // keeps the current approval state (legacy listings stay approved).
  listing.approvalStatus = req.user.role === 'admin'
    ? effectiveApprovalStatus(listing)
    : 'pending';
  await listing.save();
  await deleteOwnedUploads(oldImages.filter((src) => !listing.images.includes(src)));
  res.json({
    listing: serializeListing(listing, { includeOwnerContact: true, favouriteIds: favouriteIdsOf(req) }),
  });
}));

router.delete('/:id', requireAuth, asyncRoute(async (req, res) => {
  const listing = await findListing(req.params.id);
  assertCanManage(req, listing, 'delete');
  const images = [...listing.images];
  await listing.deleteOne();
  await deleteOwnedUploads(images);
  await User.updateMany({ favourites: listing._id }, { $pull: { favourites: listing._id } });
  res.json({ ok: true });
}));

export default router;
