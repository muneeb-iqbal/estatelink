import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import cookieParser from 'cookie-parser';
import express from 'express';
import mongoose from 'mongoose';
import multer from 'multer';
import { clientDist, config, seedAssetsDir, uploadsDir } from './config.js';
import adminRoutes from './routes/admin.js';
import authRoutes from './routes/auth.js';
import listingRoutes from './routes/listings.js';
import { attachUser, requireAuth } from './utils/auth.js';
import { HttpError } from './utils/http.js';

fs.mkdirSync(uploadsDir, { recursive: true });

const IMAGE_TYPES = {
  'image/jpeg': { ext: '.jpg', signature: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  'image/png': {
    ext: '.png',
    signature: (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  },
  'image/webp': {
    ext: '.webp',
    signature: (b) => b.subarray(0, 4).toString() === 'RIFF' && b.subarray(8, 12).toString() === 'WEBP',
  },
  'image/gif': { ext: '.gif', signature: (b) => ['GIF87a', 'GIF89a'].includes(b.subarray(0, 6).toString()) },
};

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 6 },
  fileFilter: (_req, file, cb) => {
    const ok = Boolean(IMAGE_TYPES[file.mimetype]);
    cb(ok ? null : new HttpError(400, 'Only JPG, PNG, WebP, or GIF images are allowed.'), ok);
  },
});

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  if (config.trustProxy) app.set('trust proxy', 1);
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'same-origin');
    // Google Identity Services (online sign-in button) is the only external
    // script/frame allowed; everything else is same-origin.
    res.setHeader('Content-Security-Policy', [
      "default-src 'self'",
      "script-src 'self' https://accounts.google.com",
      "frame-src https://accounts.google.com",
      "connect-src 'self' https://accounts.google.com",
      "img-src 'self' data: https:",
      "style-src 'self' 'unsafe-inline'",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
    ].join('; '));
    next();
  });
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());
  app.use(attachUser);

  // CSRF-conscious: state-changing API calls must be JSON or multipart,
  // which a cross-site form post cannot produce; the session cookie is
  // also HttpOnly + SameSite=Lax.
  app.use('/api', (req, _res, next) => {
    if (['POST', 'PATCH', 'PUT', 'DELETE'].includes(req.method)
      && !req.is('application/json')
      && !req.is('multipart/form-data')) {
      return next(new HttpError(415, 'Expected JSON or multipart form data.'));
    }
    return next();
  });

  app.get('/api/health', (_req, res) => res.json({
    ok: true,
    service: 'EstateLink API',
    database: mongoose.connection.readyState === 1 ? 'connected' : 'connecting',
    googleSignIn: config.googleClientId ? 'configured' : 'not configured',
  }));
  app.use('/api/auth', authRoutes);
  app.use('/api/listings', listingRoutes);
  app.use('/api/admin', adminRoutes);
  app.post('/api/uploads', requireAuth, upload.array('images', 6), async (req, res, next) => {
    const written = [];
    try {
      if (!req.files?.length) throw new HttpError(400, 'Choose at least one image.');
      // Validate every file's magic bytes before writing any of them, so a
      // disguised file never leaves earlier uploads orphaned on disk.
      for (const file of req.files) {
        if (!IMAGE_TYPES[file.mimetype].signature(file.buffer)) {
          throw new HttpError(400, 'One uploaded file is not a valid image.');
        }
      }
      const images = [];
      for (const file of req.files) {
        const filename = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${IMAGE_TYPES[file.mimetype].ext}`;
        const target = path.join(uploadsDir, filename);
        await fs.promises.writeFile(target, file.buffer);
        written.push(target);
        images.push(`/uploads/${filename}`);
      }
      res.status(201).json({ images });
    } catch (err) {
      await Promise.all(written.map((file) => fs.promises.rm(file, { force: true }).catch(() => {})));
      next(err);
    }
  });

  app.use('/seed', express.static(seedAssetsDir, { maxAge: '7d' }));
  app.use('/seed', (_req, res) => res.status(404).json({ error: 'Image not found.' }));
  app.use('/uploads', express.static(uploadsDir, {
    maxAge: '7d',
    setHeaders: (res) => {
      res.setHeader('Content-Security-Policy', 'sandbox');
      res.setHeader('X-Content-Type-Options', 'nosniff');
    },
  }));
  app.use('/uploads', (_req, res) => res.status(404).json({ error: 'Image not found.' }));
  app.use('/api', (_req, res) => res.status(404).json({ error: 'API route not found.' }));

  if (fs.existsSync(clientDist)) {
    app.use(express.static(clientDist));
    app.get(/^(?!\/api\/).*/, (_req, res) => res.sendFile(path.join(clientDist, 'index.html')));
  } else {
    app.get('/', (_req, res) => res.json({
      ok: true,
      message: 'EstateLink API is running. Build the client with npm run build.',
    }));
  }

  app.use((err, _req, res, _next) => {
    let status = err.status || 500;
    let message = err.message || 'Something went wrong.';
    if (err.name === 'MulterError') { status = 400; message = 'Image upload was rejected (check count and 5 MB size limit).'; }
    else if (err.type === 'entity.parse.failed') { status = 400; message = 'Request body is not valid JSON.'; }
    else if (err.type === 'entity.too.large') { status = 413; message = 'Request body is too large.'; }
    else if (err.name === 'ValidationError' || err.name === 'CastError') { status = 400; message = 'Some submitted data is invalid.'; }
    else if (err.code === 11000) { status = 409; message = 'That value is already in use.'; }
    if (status >= 500 && status !== 502 && status !== 503) {
      console.error(err);
      message = 'Something went wrong on the server.';
    }
    res.status(status).json({ error: message });
  });
  return app;
}
