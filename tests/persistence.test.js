import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { test } from 'node:test';
import mongoose from 'mongoose';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../server/src/app.js';
import { seedDemoData } from '../server/src/seed.js';

// Restart-persistence proof: data written to a real MongoDB data directory
// survives a full database + app restart against the same directory.
test('listings and accounts persist across a server/database restart', async () => {
  const base = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'data', 'test-tmp');
  await fs.mkdir(base, { recursive: true });
  const dbPath = await fs.mkdtemp(path.join(base, 'persist-'));
  let listingId;
  try {
    let mongo = await MongoMemoryServer.create({
      instance: { dbPath, storageEngine: 'wiredTiger' },
    });
    await mongoose.connect(mongo.getUri('estatelink-persist'));
    await seedDemoData();
    let app = createApp();
    const login = await request(app).post('/api/auth/login')
      .send({ email: 'seller@estatelink.demo', password: 'DemoSeller123' }).expect(200);
    const cookie = login.headers['set-cookie'][0].split(';')[0];
    const created = await request(app).post('/api/listings').set('Cookie', cookie).send({
      title: 'Persistence proof home',
      description: 'Created before a restart; must still exist after it.',
      address: 'Restart Street, Bahawalnagar',
      city: 'Bahawalnagar',
      price: 60000,
      type: 'rent',
      bedrooms: 3,
      bathrooms: 2,
      images: ['/seed/house-canal-1.svg'],
    }).expect(201);
    listingId = created.body.listing.id;

    await mongoose.disconnect();
    await mongo.stop({ doCleanup: false });

    // "Restart": brand-new MongoDB process + app instance, same data dir.
    mongo = await MongoMemoryServer.create({
      instance: { dbPath, storageEngine: 'wiredTiger' },
    });
    await mongoose.connect(mongo.getUri('estatelink-persist'));
    app = createApp();
    // The listing was created by a seller, so it is pending approval:
    // hidden from public search after the restart, but still stored and
    // visible to its owner.
    const found = await request(app).get('/api/listings?q=Persistence%20proof').expect(200);
    assert.equal(found.body.total, 0);
    const relogin = await request(app).post('/api/auth/login')
      .send({ email: 'seller@estatelink.demo', password: 'DemoSeller123' }).expect(200);
    const cookie2 = relogin.headers['set-cookie'][0].split(';')[0];
    const mine = await request(app).get('/api/listings/mine')
      .set('Cookie', cookie2).expect(200);
    const persisted = mine.body.listings.find((item) => item.id === listingId);
    assert.ok(persisted);
    assert.equal(persisted.approvalStatus, 'pending');

    await mongoose.disconnect();
    await mongo.stop({ doCleanup: false });
  } finally {
    if (mongoose.connection.readyState !== 0) await mongoose.disconnect().catch(() => {});
    await fs.rm(dbPath, { recursive: true, force: true });
  }
});
