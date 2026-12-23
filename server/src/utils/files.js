import fs from 'node:fs/promises';
import path from 'node:path';
import { uploadsDir } from '../config.js';

export async function deleteOwnedUploads(images = []) {
  await Promise.all(images
    .filter((src) => /^\/uploads\/[\w.-]+$/.test(src))
    .map((src) => fs.rm(path.join(uploadsDir, path.basename(src)), { force: true })
      .catch(() => {})));
}
