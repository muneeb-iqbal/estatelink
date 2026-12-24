import fs from 'node:fs/promises';
import path from 'node:path';
import mongoose from 'mongoose';
import { config, dataDir } from './config.js';

let memoryServer = null;
let connecting = null;

export async function connectDatabase(uriOverride = '') {
  if (mongoose.connection.readyState === 1) return mongoose.connection;
  if (connecting) return connecting;
  connecting = connectDatabaseOnce(uriOverride).finally(() => { connecting = null; });
  return connecting;
}

async function connectDatabaseOnce(uriOverride = '') {
  let uri = uriOverride || config.mongoUri;
  if (!uri) {
    // Proof-machine fallback: a real MongoDB binary with persistent on-disk data.
    // The Windows package sets MONGODB_URI to locally installed MongoDB instead.
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    const dbPath = path.join(dataDir, 'mongo');
    await fs.mkdir(dbPath, { recursive: true });
    memoryServer = await MongoMemoryServer.create({
      instance: { dbPath, storageEngine: 'wiredTiger' },
    });
    uri = memoryServer.getUri('estatelink');
    console.log(`[db] embedded MongoDB (persistent): ${dbPath}`);
  } else {
    console.log('[db] connecting to configured MongoDB');
  }
  await mongoose.connect(uri);
  return mongoose.connection;
}

export async function disconnectDatabase() {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop({ doCleanup: false });
    memoryServer = null;
  }
}
