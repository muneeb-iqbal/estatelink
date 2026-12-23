import fs from 'node:fs/promises';
import path from 'node:path';
import { uploadsDir } from './config.js';
import { connectDatabase, disconnectDatabase } from './db.js';
import { resetDemoData, seedDemoData } from './seed.js';

await connectDatabase();
const reset = process.argv.includes('--reset');
const result = reset ? await resetDemoData() : await seedDemoData();
if (reset) {
  // A reset also removes locally uploaded demo photos (seed artwork stays).
  const files = await fs.readdir(uploadsDir).catch(() => []);
  await Promise.all(files
    .filter((name) => name !== '.gitkeep')
    .map((name) => fs.rm(path.join(uploadsDir, name), { force: true }).catch(() => {})));
}
console.log(result);
await disconnectDatabase();
