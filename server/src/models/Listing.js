import mongoose from 'mongoose';

export const LISTING_STATUSES = ['available', 'reserved', 'sold', 'rented'];

// Moderation state, deliberately separate from the availability `status`
// above: a seller changing availability must never be able to approve
// their own listing. Only the admin approval endpoint changes this.
export const APPROVAL_STATUSES = ['pending', 'approved', 'rejected'];

// Listings created before the approval feature have no approvalStatus field
// in MongoDB (e.g. the copy already seeded on the demo laptop). Those are
// treated as approved so existing public listings never vanish; every new
// listing created through the API is explicitly set to pending (or approved
// when an admin creates it) by the create route.
export const PUBLIC_APPROVAL_FILTER = {
  $or: [
    { approvalStatus: 'approved' },
    { approvalStatus: { $exists: false } },
    { approvalStatus: null },
  ],
};

export function effectiveApprovalStatus(doc) {
  return doc.approvalStatus || 'approved';
}

export function isApproved(doc) {
  return effectiveApprovalStatus(doc) === 'approved';
}

const listingSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, minlength: 4, maxlength: 100 },
    description: { type: String, required: true, trim: true, minlength: 12, maxlength: 3000 },
    address: { type: String, required: true, trim: true, maxlength: 180 },
    city: { type: String, required: true, trim: true, maxlength: 60 },
    price: { type: Number, required: true, min: 1, max: 1_000_000_000_000 },
    discountPrice: { type: Number, default: null, min: 1, max: 1_000_000_000_000 },
    offer: { type: Boolean, default: false },
    type: { type: String, enum: ['rent', 'sale'], required: true },
    bedrooms: { type: Number, required: true, min: 0, max: 30 },
    bathrooms: { type: Number, required: true, min: 0, max: 30 },
    areaMarla: { type: Number, default: null, min: 0, max: 10000 },
    furnished: { type: Boolean, default: false },
    parking: { type: Boolean, default: false },
    status: { type: String, enum: LISTING_STATUSES, default: 'available', index: true },
    // Default 'approved' is only a legacy-data guard (see above); the create
    // route always sets this explicitly for new listings.
    approvalStatus: {
      type: String, enum: APPROVAL_STATUSES, default: 'approved', index: true,
    },
    images: {
      type: [String],
      required: true,
      validate: {
        validator: (v) => Array.isArray(v) && v.length >= 1 && v.length <= 6,
        message: 'A listing needs 1 to 6 images.',
      },
    },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  },
  { timestamps: true },
);

listingSchema.index({ title: 'text', address: 'text', city: 'text' });

export function serializeListing(doc, { includeOwnerContact = false, favouriteIds = null } = {}) {
  const owner = doc.owner && typeof doc.owner === 'object' && doc.owner.name ? doc.owner : null;
  const id = doc._id.toString();
  return {
    id,
    title: doc.title,
    description: doc.description,
    address: doc.address,
    city: doc.city,
    price: doc.price,
    discountPrice: doc.discountPrice,
    offer: doc.offer,
    type: doc.type,
    bedrooms: doc.bedrooms,
    bathrooms: doc.bathrooms,
    areaMarla: doc.areaMarla,
    furnished: doc.furnished,
    parking: doc.parking,
    status: doc.status,
    approvalStatus: effectiveApprovalStatus(doc),
    images: doc.images,
    isFavourite: favouriteIds ? favouriteIds.includes(id) : false,
    ownerId: owner ? owner._id.toString() : doc.owner.toString(),
    owner: owner
      ? {
          id: owner._id.toString(),
          name: owner.name,
          ...(includeOwnerContact
            ? { email: owner.email, contactPhone: owner.contactPhone }
            : {}),
        }
      : null,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

export const Listing = mongoose.models.Listing || mongoose.model('Listing', listingSchema);
