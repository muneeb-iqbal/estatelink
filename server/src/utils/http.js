export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function asyncRoute(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}

export function requireFields(body, fields) {
  for (const field of fields) {
    if (body[field] === undefined || body[field] === null || body[field] === '') {
      throw new HttpError(400, `${field} is required.`);
    }
  }
}

export function cleanString(value, field, { min = 0, max = 500 } = {}) {
  const text = String(value ?? '').trim();
  if (text.length < min) throw new HttpError(400, `${field} must be at least ${min} characters.`);
  if (text.length > max) throw new HttpError(400, `${field} must be at most ${max} characters.`);
  return text;
}

export function escapeRegex(text) {
  return String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
