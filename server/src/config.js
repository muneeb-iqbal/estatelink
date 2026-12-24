import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
export const rootDir = path.resolve(here, '..', '..');
export const dataDir = path.join(rootDir, 'data');
export const uploadsDir = process.env.VERCEL
  ? path.join('/tmp', 'estatelink-uploads')
  : path.join(dataDir, 'uploads');
export const clientDist = path.join(rootDir, 'client', 'dist');
export const seedAssetsDir = path.join(rootDir, 'server', 'public', 'seed');

export const config = {
  port: Number(process.env.PORT || 5000),
  host: process.env.HOST || '0.0.0.0',
  mongoUri: process.env.MONGODB_URI || '',
  jwtSecret: process.env.JWT_SECRET || loadOrCreateLocalSecret(),
  isProduction: process.env.NODE_ENV === 'production',
  // Read live so tests / hosting dashboards can set it without code changes.
  get googleClientId() {
    // Public Client ID fallback so laptop and online copies match;
    // GOOGLE_CLIENT_ID env still overrides it.
    return (process.env.GOOGLE_CLIENT_ID
      || '384917979394-vm8b18lgi541rsub3t24poptfukb7rda.apps.googleusercontent.com').trim();
  },
  get trustProxy() {
    return process.env.TRUST_PROXY === 'true' || this.isProduction;
  },
};

if (config.isProduction && !process.env.JWT_SECRET) {
  throw new Error('JWT_SECRET must be set in production.');
}
if (config.isProduction && !config.mongoUri) {
  throw new Error('MONGODB_URI must be set in production (for example a MongoDB Atlas URI).');
}

function loadOrCreateLocalSecret() {
  const secretPath = path.join(dataDir, '.jwt-secret');
  try {
    const existing = fs.readFileSync(secretPath, 'utf8').trim();
    if (existing.length >= 32) return existing;
  } catch { /* first run */ }
  fs.mkdirSync(dataDir, { recursive: true });
  const secret = crypto.randomBytes(48).toString('hex');
  fs.writeFileSync(secretPath, secret, { mode: 0o600 });
  return secret;
}
