import { HttpError } from './http.js';

// Verifies a Google Identity Services ID token ("credential") on the server.
// Steps: (1) local shape/audience/issuer/expiry checks so obviously invalid
// tokens are rejected without a network call, then (2) Google's tokeninfo
// endpoint, which validates the signature and returns the verified claims.
// Returns { googleId, email, name, avatarUrl } or throws HttpError.
export async function verifyGoogleIdToken(credential, clientId, fetchImpl = fetch) {
  if (!clientId) {
    throw new HttpError(503, 'Google sign-in is not configured on this server. Use email and password.');
  }
  if (typeof credential !== 'string' || credential.length < 20 || credential.length > 4096) {
    throw new HttpError(400, 'Google credential is missing or invalid.');
  }
  const parts = credential.split('.');
  if (parts.length !== 3) throw new HttpError(401, 'Google sign-in could not be verified.');
  let payload;
  try {
    payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
  } catch {
    throw new HttpError(401, 'Google sign-in could not be verified.');
  }
  const nowSeconds = Math.floor(Date.now() / 1000);
  if (
    payload.aud !== clientId
    || !['accounts.google.com', 'https://accounts.google.com'].includes(payload.iss)
    || !payload.exp || payload.exp <= nowSeconds
    || !payload.sub || !payload.email
  ) {
    throw new HttpError(401, 'Google sign-in could not be verified.');
  }

  let info;
  try {
    const response = await fetchImpl(
      `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`,
      { signal: AbortSignal.timeout(8000) },
    );
    if (!response.ok) throw new HttpError(401, 'Google sign-in could not be verified.');
    info = await response.json();
  } catch (err) {
    if (err instanceof HttpError) throw err;
    throw new HttpError(502, 'Google sign-in service could not be reached. Try email and password.');
  }
  if (
    info.aud !== clientId
    || info.sub !== payload.sub
    || !(info.email_verified === true || info.email_verified === 'true')
    || !info.email
  ) {
    throw new HttpError(401, 'Google sign-in could not be verified.');
  }
  return {
    googleId: info.sub,
    email: String(info.email).toLowerCase(),
    name: String(info.name || info.email.split('@')[0]).slice(0, 60),
    avatarUrl: /^https:\/\//.test(info.picture || '') ? info.picture : '',
  };
}
