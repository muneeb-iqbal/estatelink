import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../server/src/app.js';
import { seedDemoData } from '../server/src/seed.js';

// Listing-approval workflow: a seller's new listing is pending and hidden
// from the public until an admin approves it. Approval is a separate state
// from availability status, so a seller can never self-approve.
let mongo;
let app;
const cookies = {};
const ids = {};

async function login(email, password) {
  const res = await request(app).post('/api/auth/login').send({ email, password }).expect(200);
  return { cookie: res.headers['set-cookie'][0].split(';')[0], user: res.body.user };
}

function payload(overrides = {}) {
  return {
    title: 'Approval workflow test home',
    description: 'A listing created to prove the admin approval workflow.',
    address: 'Approval Street, Bahawalnagar',
    city: 'Bahawalnagar',
    price: 50000,
    type: 'rent',
    bedrooms: 3,
    bathrooms: 2,
    areaMarla: 7,
    furnished: true,
    parking: true,
    status: 'available',
    images: ['/seed/house-canal-1.svg'],
    ...overrides,
  };
}

async function setApproval(id, approvalStatus, cookie = cookies.admin) {
  return request(app).patch(`/api/admin/listings/${id}/approval`)
    .set('Cookie', cookie).send({ approvalStatus });
}

before(async () => {
  delete process.env.GOOGLE_CLIENT_ID;
  const base = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'data', 'test-tmp');
  await fs.mkdir(base, { recursive: true });
  const dbPath = await fs.mkdtemp(path.join(base, 'approval-'));
  mongo = await MongoMemoryServer.create({ instance: { dbPath } });
  mongo.__dbPath = dbPath;
  await mongoose.connect(mongo.getUri('estatelink-approval-test'));
  await seedDemoData();
  app = createApp();
  cookies.seller = (await login('seller@estatelink.demo', 'DemoSeller123')).cookie;
  cookies.buyer = (await login('buyer@estatelink.demo', 'DemoBuyer123')).cookie;
  const admin = await login('admin@estatelink.demo', 'DemoAdmin123');
  cookies.admin = admin.cookie;
  ids.seller = (await login('seller@estatelink.demo', 'DemoSeller123')).user.id;
});

after(async () => {
  await mongoose.disconnect();
  if (mongo) {
    await mongo.stop({ doCleanup: false });
    await fs.rm(mongo.__dbPath, { recursive: true, force: true });
  }
});

test('seeded demo listings are approved and public', async () => {
  const all = await request(app).get('/api/listings?limit=24').expect(200);
  assert.equal(all.body.total, 14);
  assert.ok(all.body.listings.every((item) => item.approvalStatus === 'approved'));
  const summary = await request(app).get('/api/admin/summary')
    .set('Cookie', cookies.admin).expect(200);
  assert.equal(summary.body.pendingApprovals, 0);
  assert.equal(summary.body.byApproval.approved, 14);
});

test('new seller listing is pending: hidden publicly, visible to owner and admin', async () => {
  const created = await request(app).post('/api/listings').set('Cookie', cookies.seller)
    .send(payload()).expect(201);
  ids.pending = created.body.listing.id;
  assert.equal(created.body.listing.approvalStatus, 'pending');

  // Public list, search and detail hide it (404, existence not leaked).
  const list = await request(app).get('/api/listings?limit=24').expect(200);
  assert.equal(list.body.total, 14);
  assert.ok(list.body.listings.every((item) => item.id !== ids.pending));
  const search = await request(app).get('/api/listings?q=Approval%20workflow').expect(200);
  assert.equal(search.body.total, 0);
  await request(app).get(`/api/listings/${ids.pending}`).expect(404);
  // Another signed-in user cannot see or save it either.
  await request(app).get(`/api/listings/${ids.pending}`)
    .set('Cookie', cookies.buyer).expect(404);
  await request(app).post(`/api/listings/${ids.pending}/favourite`)
    .set('Cookie', cookies.buyer).send({}).expect(404);

  // Owner sees it in My listings and on the detail page; admin sees it too.
  const mine = await request(app).get('/api/listings/mine')
    .set('Cookie', cookies.seller).expect(200);
  const own = mine.body.listings.find((item) => item.id === ids.pending);
  assert.ok(own);
  assert.equal(own.approvalStatus, 'pending');
  const ownerDetail = await request(app).get(`/api/listings/${ids.pending}`)
    .set('Cookie', cookies.seller).expect(200);
  assert.equal(ownerDetail.body.listing.approvalStatus, 'pending');
  const adminDetail = await request(app).get(`/api/listings/${ids.pending}`)
    .set('Cookie', cookies.admin).expect(200);
  assert.equal(adminDetail.body.listing.approvalStatus, 'pending');

  const summary = await request(app).get('/api/admin/summary')
    .set('Cookie', cookies.admin).expect(200);
  assert.equal(summary.body.pendingApprovals, 1);
});

test('seller cannot self-approve via create, edit, status, or the admin endpoint', async () => {
  // approvalStatus smuggled into the create payload is ignored.
  const smuggled = await request(app).post('/api/listings').set('Cookie', cookies.seller)
    .send(payload({ title: 'Smuggled approval home', approvalStatus: 'approved' }))
    .expect(201);
  assert.equal(smuggled.body.listing.approvalStatus, 'pending');
  ids.smuggled = smuggled.body.listing.id;

  // ...into an edit payload too.
  const edited = await request(app).patch(`/api/listings/${ids.smuggled}`)
    .set('Cookie', cookies.seller)
    .send(payload({ title: 'Smuggled approval home edited', approvalStatus: 'approved' }))
    .expect(200);
  assert.equal(edited.body.listing.approvalStatus, 'pending');

  // Availability status changes never affect approval.
  const status = await request(app).patch(`/api/listings/${ids.smuggled}/status`)
    .set('Cookie', cookies.seller).send({ status: 'reserved' }).expect(200);
  assert.equal(status.body.listing.status, 'reserved');
  assert.equal(status.body.listing.approvalStatus, 'pending');
  await request(app).get(`/api/listings/${ids.smuggled}`).expect(404);

  // The approval endpoint itself is admin-only.
  await setApproval(ids.smuggled, 'approved', cookies.seller).then((res) => {
    assert.equal(res.status, 403);
  });
  await request(app).patch(`/api/admin/listings/${ids.smuggled}/approval`)
    .send({ approvalStatus: 'approved' }).expect(401);
  // Invalid approval values are rejected even for the admin.
  await setApproval(ids.smuggled, 'pending').then((res) => {
    assert.equal(res.status, 400);
  });
  await setApproval('not-an-id', 'approved').then((res) => {
    assert.equal(res.status, 404);
  });
});

test('admin approve makes it public; owner edit resubmits; favourites hide while pending', async () => {
  const approved = await setApproval(ids.pending, 'approved').then((res) => {
    assert.equal(res.status, 200);
    return res.body.listing;
  });
  assert.equal(approved.approvalStatus, 'approved');
  await request(app).get(`/api/listings/${ids.pending}`).expect(200);
  const search = await request(app).get('/api/listings?q=Approval%20workflow').expect(200);
  assert.equal(search.body.total, 1);

  // Buyer saves it while public...
  await request(app).post(`/api/listings/${ids.pending}/favourite`)
    .set('Cookie', cookies.buyer).send({}).expect(200);
  let favs = await request(app).get('/api/listings/favourites')
    .set('Cookie', cookies.buyer).expect(200);
  assert.ok(favs.body.listings.some((item) => item.id === ids.pending));

  // ...owner edits it, so it goes back to pending and disappears again.
  const edited = await request(app).patch(`/api/listings/${ids.pending}`)
    .set('Cookie', cookies.seller)
    .send(payload({ title: 'Approval workflow test home (edited)' })).expect(200);
  assert.equal(edited.body.listing.approvalStatus, 'pending');
  await request(app).get(`/api/listings/${ids.pending}`).expect(404);
  favs = await request(app).get('/api/listings/favourites')
    .set('Cookie', cookies.buyer).expect(200);
  assert.ok(favs.body.listings.every((item) => item.id !== ids.pending));

  // Re-approval brings it (and the saved favourite) back.
  await setApproval(ids.pending, 'approved').then((res) => assert.equal(res.status, 200));
  favs = await request(app).get('/api/listings/favourites')
    .set('Cookie', cookies.buyer).expect(200);
  assert.ok(favs.body.listings.some((item) => item.id === ids.pending));
});

test('admin reject keeps it hidden but owner-visible; owner edit resubmits', async () => {
  const rejected = await setApproval(ids.smuggled, 'rejected').then((res) => {
    assert.equal(res.status, 200);
    return res.body.listing;
  });
  assert.equal(rejected.approvalStatus, 'rejected');
  await request(app).get(`/api/listings/${ids.smuggled}`).expect(404);
  await request(app).get(`/api/listings/${ids.smuggled}`)
    .set('Cookie', cookies.buyer).expect(404);
  const ownerDetail = await request(app).get(`/api/listings/${ids.smuggled}`)
    .set('Cookie', cookies.seller).expect(200);
  assert.equal(ownerDetail.body.listing.approvalStatus, 'rejected');

  const edited = await request(app).patch(`/api/listings/${ids.smuggled}`)
    .set('Cookie', cookies.seller)
    .send(payload({ title: 'Smuggled approval home fixed' })).expect(200);
  assert.equal(edited.body.listing.approvalStatus, 'pending');
});

test('admin-created listing is approved immediately; admin edit keeps approval', async () => {
  const created = await request(app).post('/api/listings').set('Cookie', cookies.admin)
    .send(payload({ title: 'Admin published home' })).expect(201);
  assert.equal(created.body.listing.approvalStatus, 'approved');
  await request(app).get(`/api/listings/${created.body.listing.id}`).expect(200);

  // Admin editing someone else's approved listing does not unpublish it.
  const edited = await request(app).patch(`/api/listings/${ids.pending}`)
    .set('Cookie', cookies.admin)
    .send(payload({ title: 'Approval workflow test home (admin tidy)' })).expect(200);
  assert.equal(edited.body.listing.approvalStatus, 'approved');
  await request(app).get(`/api/listings/${ids.pending}`).expect(200);
});

test('legacy listing without approvalStatus stays public (laptop database)', async () => {
  // Simulate a document written before the approval feature existed:
  // inserted raw, with no approvalStatus field at all.
  const legacyId = new mongoose.Types.ObjectId();
  await mongoose.connection.collection('listings').insertOne({
    _id: legacyId,
    title: 'Legacy pre-approval home',
    description: 'Seeded before approval existed; must stay public.',
    address: 'Legacy Street, Bahawalnagar',
    city: 'Bahawalnagar',
    price: 42000,
    discountPrice: null,
    offer: false,
    type: 'rent',
    bedrooms: 3,
    bathrooms: 2,
    areaMarla: 6,
    furnished: false,
    parking: true,
    status: 'available',
    images: ['/seed/house-canal-1.svg'],
    owner: new mongoose.Types.ObjectId(ids.seller),
    createdAt: new Date(),
    updatedAt: new Date(),
  });

  const detail = await request(app).get(`/api/listings/${legacyId}`).expect(200);
  assert.equal(detail.body.listing.approvalStatus, 'approved');
  const search = await request(app).get('/api/listings?q=Legacy%20pre-approval').expect(200);
  assert.equal(search.body.total, 1);

  // An owner availability change must not accidentally unpublish it.
  const status = await request(app).patch(`/api/listings/${legacyId}/status`)
    .set('Cookie', cookies.seller).send({ status: 'reserved' }).expect(200);
  assert.equal(status.body.listing.approvalStatus, 'approved');
  await request(app).get(`/api/listings/${legacyId}`).expect(200);
});
