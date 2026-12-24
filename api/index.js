import { createApp } from '../server/src/app.js';
import { connectDatabase } from '../server/src/db.js';

// Vercel serverless entry point: the same Express app that runs on the
// laptop / Render, exported as a function. Database connection is cached
// across warm invocations by connectDatabase().
const app = createApp();

export default async function handler(req, res) {
  await connectDatabase();
  return app(req, res);
}
