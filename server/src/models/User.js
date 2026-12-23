import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 60 },
    email: {
      type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 120,
    },
    passwordHash: { type: String, required: true, select: false },
    contactPhone: { type: String, trim: true, maxlength: 24, default: '' },
    avatarUrl: { type: String, default: '', maxlength: 500 },
    role: { type: String, enum: ['user', 'admin'], default: 'user' },
    authProvider: { type: String, enum: ['password', 'google'], default: 'password' },
    // Google "sub" claim for accounts created/linked through Google sign-in.
    googleId: { type: String, unique: true, sparse: true },
    favourites: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Listing' }],
  },
  { timestamps: true },
);

userSchema.methods.toPublic = function toPublic() {
  return {
    id: this._id.toString(),
    name: this.name,
    email: this.email,
    contactPhone: this.contactPhone,
    avatarUrl: this.avatarUrl,
    role: this.role,
    authProvider: this.authProvider,
    favouriteIds: (this.favourites || []).map((id) => id.toString()),
    createdAt: this.createdAt,
  };
};

export const User = mongoose.models.User || mongoose.model('User', userSchema);
