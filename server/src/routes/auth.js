import crypto from 'node:crypto';
import { Router } from 'express';
import { config } from '../config.js';
import { Listing } from '../models/Listing.js';
import { User } from '../models/User.js';
import { clearSession, issueSession, requireAuth } from '../utils/auth.js';
import { deleteOwnedUploads } from '../utils/files.js';
import { verifyGoogleIdToken } from '../utils/google.js';
import { asyncRoute, cleanString, HttpError, requireFields } from '../utils/http.js';
import { hashPassword, verifyPassword } from '../utils/password.js';

const router = Router();
const attempts = new Map();

function rateLimit(req, _res, next) {
  const key = req.ip || 'local';
  const now = Date.now();
  if (attempts.size > 5000) attempts.clear();
  const recent = (attempts.get(key) || []).filter((t) => now - t < 15 * 60 * 1000);
  if (recent.length >= 30) return next(new HttpError(429, 'Too many attempts. Try again later.'));
  recent.push(now);
  attempts.set(key, recent);
  return next();
}

function validEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function validPhone(phone) {
  return phone === '' || /^[+()\-.\s\d]{7,24}$/.test(phone);
}

function checkPassword(password) {
  if (typeof password !== 'string' || password.length < 8 || password.length > 128) {
    throw new HttpError(400, 'Password must be 8 to 128 characters.');
  }
}

router.post('/register', rateLimit, asyncRoute(async (req, res) => {
  requireFields(req.body, ['name', 'email', 'password']);
  const name = cleanString(req.body.name, 'Name', { min: 2, max: 60 });
  const email = cleanString(req.body.email, 'Email', { max: 120 }).toLowerCase();
  checkPassword(req.body.password);
  if (!validEmail(email)) throw new HttpError(400, 'Enter a valid email address.');
  const contactPhone = cleanString(req.body.contactPhone || '', 'Contact phone', { max: 24 });
  if (!validPhone(contactPhone)) throw new HttpError(400, 'Enter a valid phone / WhatsApp number.');
  if (await User.findOne({ email })) throw new HttpError(409, 'An account with this email already exists.');
  const user = await User.create({
    name,
    email,
    passwordHash: await hashPassword(req.body.password),
    contactPhone,
  });
  issueSession(res, user);
  res.status(201).json({ user: user.toPublic() });
}));

router.post('/login', rateLimit, asyncRoute(async (req, res) => {
  requireFields(req.body, ['email', 'password']);
  const email = cleanString(req.body.email, 'Email', { max: 120 }).toLowerCase();
  const user = await User.findOne({ email }).select('+passwordHash');
  const hashToCheck = user?.passwordHash
    || 'scrypt:00000000000000000000000000000000:' + '0'.repeat(128);
  const passwordOk = await verifyPassword(String(req.body.password).slice(0, 128), hashToCheck);
  if (!user || !passwordOk) {
    throw new HttpError(401, 'Email or password is incorrect.');
  }
  issueSession(res, user);
  res.json({ user: user.toPublic() });
}));

// Google sign-in (online only). The browser sends the Google ID token from
// Google Identity Services; the server verifies it with Google before
// issuing the same EstateLink JWT cookie as email/password login.
// Unconfigured (no GOOGLE_CLIENT_ID) -> honest 503, never a fake login.
router.post('/google', rateLimit, asyncRoute(async (req, res) => {
  const profile = await verifyGoogleIdToken(req.body?.credential, config.googleClientId);
  let user = await User.findOne({ $or: [{ googleId: profile.googleId }, { email: profile.email }] });
  if (!user) {
    user = await User.create({
      name: profile.name,
      email: profile.email,
      // Random unusable password: Google accounts sign in through Google,
      // but can set a password later from the profile page.
      passwordHash: await hashPassword(crypto.randomBytes(32).toString('hex')),
      avatarUrl: profile.avatarUrl,
      authProvider: 'google',
      googleId: profile.googleId,
      role: profile.email === (process.env.ADMIN_EMAIL || 'estatelink.fyp@gmail.com').toLowerCase() ? 'admin' : 'user',
    });
  } else if (!user.googleId) {
    user.googleId = profile.googleId;
    if (!user.avatarUrl && profile.avatarUrl) user.avatarUrl = profile.avatarUrl;
    await user.save();
  }
  // Project owner admin: only via Google-verified email, never plain signup.
  const adminEmail = (process.env.ADMIN_EMAIL || 'estatelink.fyp@gmail.com').toLowerCase();
  if (profile.email === adminEmail && user.role !== 'admin') {
    user.role = 'admin';
    await user.save();
  }
  issueSession(res, user, 'google');
  res.json({ user: user.toPublic() });
}));

router.post('/logout', (req, res) => {
  clearSession(res);
  res.json({ ok: true });
});

router.get('/me', requireAuth, (req, res) => res.json({ user: req.user.toPublic() }));

router.patch('/me', requireAuth, asyncRoute(async (req, res) => {
  const user = await User.findById(req.user._id).select('+passwordHash');
  // Owner admin account: email/password can only be changed from a
  // Google-verified session, so a shared demo password cannot lock
  // the owner out.
  const adminEmail = (process.env.ADMIN_EMAIL || 'estatelink.fyp@gmail.com').toLowerCase();
  if (user.email === adminEmail && req.authVia !== 'google'
    && (req.body.password || req.body.email !== undefined)) {
    throw new HttpError(403, 'Sign in with Google to change this account email or password.');
  }
  if (req.body.name !== undefined) user.name = cleanString(req.body.name, 'Name', { min: 2, max: 60 });
  if (req.body.contactPhone !== undefined) {
    const contactPhone = cleanString(req.body.contactPhone, 'Contact phone', { max: 24 });
    if (!validPhone(contactPhone)) throw new HttpError(400, 'Enter a valid phone / WhatsApp number.');
    user.contactPhone = contactPhone;
  }
  if (req.body.email !== undefined) {
    const email = cleanString(req.body.email, 'Email', { max: 120 }).toLowerCase();
    if (!validEmail(email)) throw new HttpError(400, 'Enter a valid email address.');
    const clash = await User.findOne({ email, _id: { $ne: user._id } });
    if (clash) throw new HttpError(409, 'That email is already in use.');
    user.email = email;
  }
  if (req.body.password) {
    checkPassword(String(req.body.password));
    user.passwordHash = await hashPassword(String(req.body.password));
  }
  let oldAvatar = '';
  if (req.body.avatarUrl !== undefined) {
    const avatarUrl = cleanString(req.body.avatarUrl, 'Avatar URL', { max: 500 });
    if (avatarUrl !== '' && !/^\/uploads\/[\w.-]+$/.test(avatarUrl) && !/^https:\/\/[\w.-]+(\/\S*)?$/.test(avatarUrl)) {
      throw new HttpError(400, 'Avatar must be an uploaded image or an https image URL.');
    }
    oldAvatar = user.avatarUrl;
    user.avatarUrl = avatarUrl;
  }
  await user.save();
  if (oldAvatar && oldAvatar !== user.avatarUrl) await deleteOwnedUploads([oldAvatar]);
  res.json({ user: user.toPublic() });
}));

router.delete('/me', requireAuth, asyncRoute(async (req, res) => {
  const owned = await Listing.find({ owner: req.user._id }).select('_id images');
  const ownedIds = owned.map((item) => item._id);
  await deleteOwnedUploads(owned.flatMap((item) => item.images));
  if (req.user.avatarUrl) await deleteOwnedUploads([req.user.avatarUrl]);
  await Listing.deleteMany({ owner: req.user._id });
  // Remove the deleted listings from everyone else's favourites.
  await User.updateMany({ favourites: { $in: ownedIds } }, { $pull: { favourites: { $in: ownedIds } } });
  await User.findByIdAndDelete(req.user._id);
  clearSession(res);
  res.json({ ok: true });
}));

export default router;
