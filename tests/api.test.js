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

let mongo;
let app;
const cookies = {};

const PNG = Buffer.from(
  '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c6360000000020001e221bc330000000049454e44ae426082',
  'hex',
);

function cookieFrom(response) {
  const raw = response.headers['set-cookie']?.[0] || '';
  assert.match(raw, /estatelink_session=/);
  assert.match(raw, /HttpOnly/i);
  return raw.split(';')[0];
}

async function login(email, password) {
  const res = await request(app).post('/api/auth/login').send({ email, password }).expect(200);
  return { cookie: cookieFrom(res), user: res.body.user };
}

async function approveListing(id) {
  const res = await request(app).patch(`/api/admin/listings/${id}/approval`)
    .set('Cookie', cookies.admin).send({ approvalStatus: 'approved' }).expect(200);
  assert.equal(res.body.listing.approvalStatus, 'approved');
  return res.body.listing;
}

function listingPayload(overrides = {}) {
  return {
    title: 'Test family home in Bahawalnagar',
    description: 'A temporary listing created by the automated EstateLink test suite.',
    address: 'Test Street, Bahawalnagar',
    city: 'Bahawalnagar',
    price: 45000,
    discountPrice: 40000,
    offer: true,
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

before(async () => {
  delete process.env.GOOGLE_CLIENT_ID;
  // Keep the ephemeral database under the project (some sandboxes have a
  // tiny /tmp); it is removed again in after().
  const base = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'data', 'test-tmp');
  await fs.mkdir(base, { recursive: true });
  const dbPath = await fs.mkdtemp(path.join(base, 'api-'));
  mongo = await MongoMemoryServer.create({ instance: { dbPath } });
  mongo.__dbPath = dbPath;
  await mongoose.connect(mongo.getUri('estatelink-test'));
  await seedDemoData();
  app = createApp();
  cookies.seller = (await login('seller@estatelink.demo', 'DemoSeller123')).cookie;
  cookies.buyer = (await login('buyer@estatelink.demo', 'DemoBuyer123')).cookie;
  cookies.admin = (await login('admin@estatelink.demo', 'DemoAdmin123')).cookie;
});

after(async () => {
  await mongoose.disconnect();
  if (mongo) {
    await mongo.stop({ doCleanup: false });
    await fs.rm(mongo.__dbPath, { recursive: true, force: true });
  }
});

test('health and seeded browse: 14 listings, 3 local images each', async () => {
  const health = await request(app).get('/api/health').expect(200);
  assert.equal(health.body.ok, true);
  assert.equal(health.body.googleSignIn, 'configured');

  const all = await request(app).get('/api/listings?limit=24').expect(200);
  assert.equal(all.body.total, 14);
  for (const item of all.body.listings) {
    assert.equal(item.images.length, 3);
    assert.ok(item.images.every((src) => src.startsWith('/seed/')));
    assert.ok(['available', 'reserved', 'sold', 'rented'].includes(item.status));
    assert.equal(item.approvalStatus, 'approved');
  }
  const statuses = new Set(all.body.listings.map((item) => item.status));
  assert.deepEqual([...statuses].sort(), ['available', 'rented', 'reserved', 'sold']);
});

test('keyword search matches title/address/city and regex is escaped', async () => {
  const byCity = await request(app).get('/api/listings?q=Bahawalpur&limit=24').expect(200);
  assert.ok(byCity.body.total >= 3);
  assert.ok(byCity.body.listings.every((item) => /bahawalpur/i.test(
    `${item.title} ${item.address} ${item.city}`,
  )));
  const byArea = await request(app).get('/api/listings?q=Gulberg').expect(200);
  assert.equal(byArea.body.total, 1);
  // A regex metacharacter query must be treated literally, not match everything.
  const escaped = await request(app).get('/api/listings?q=.*').expect(200);
  assert.equal(escaped.body.total, 0);
});

test('filters: type, status, offer, furnished, parking, bedrooms, price range', async () => {
  const rent = await request(app).get('/api/listings?type=rent&limit=24').expect(200);
  assert.ok(rent.body.listings.every((item) => item.type === 'rent'));
  const reserved = await request(app).get('/api/listings?status=reserved').expect(200);
  assert.equal(reserved.body.total, 1);
  assert.equal(reserved.body.listings[0].status, 'reserved');
  const sold = await request(app).get('/api/listings?status=sold').expect(200);
  assert.equal(sold.body.total, 1);
  const offers = await request(app).get('/api/listings?offer=true&limit=24').expect(200);
  assert.ok(offers.body.total >= 4);
  assert.ok(offers.body.listings.every((item) => item.offer && item.discountPrice < item.price));
  const furnishedParking = await request(app)
    .get('/api/listings?furnished=true&parking=true&limit=24').expect(200);
  assert.ok(furnishedParking.body.listings.every((item) => item.furnished && item.parking));
  const beds = await request(app).get('/api/listings?minBedrooms=5&limit=24').expect(200);
  assert.ok(beds.body.listings.every((item) => item.bedrooms >= 5));
  const price = await request(app)
    .get('/api/listings?type=rent&minPrice=50000&maxPrice=90000&limit=24').expect(200);
  assert.ok(price.body.listings.every((item) => item.price >= 50000 && item.price <= 90000));
});

test('sorting and pagination', async () => {
  const asc = await request(app).get('/api/listings?sort=priceAsc&limit=24').expect(200);
  const prices = asc.body.listings.map((item) => item.price);
  assert.deepEqual(prices, [...prices].sort((a, b) => a - b));
  const desc = await request(app).get('/api/listings?sort=priceDesc&limit=24').expect(200);
  assert.equal(desc.body.listings[0].price, Math.max(...prices));

  const page1 = await request(app).get('/api/listings?limit=5&page=1').expect(200);
  const page2 = await request(app).get('/api/listings?limit=5&page=2').expect(200);
  assert.equal(page1.body.listings.length, 5);
  assert.equal(page1.body.pages, 3);
  const ids1 = new Set(page1.body.listings.map((item) => item.id));
  assert.ok(page2.body.listings.every((item) => !ids1.has(item.id)));
});

test('login, /me, generic credential errors, logout', async () => {
  const me = await request(app).get('/api/auth/me').set('Cookie', cookies.seller).expect(200);
  assert.equal(me.body.user.email, 'seller@estatelink.demo');
  assert.equal(me.body.user.passwordHash, undefined);

  const wrong = await request(app).post('/api/auth/login')
    .send({ email: 'seller@estatelink.demo', password: 'WrongPassword123' }).expect(401);
  const unknown = await request(app).post('/api/auth/login')
    .send({ email: 'nobody@example.com', password: 'WrongPassword123' }).expect(401);
  assert.equal(wrong.body.error, unknown.body.error);

  await request(app).get('/api/auth/me').expect(401);
  const out = await request(app).post('/api/auth/logout')
    .set('Cookie', cookies.buyer).send({}).expect(200);
  assert.match(out.headers['set-cookie']?.[0] || '', /estatelink_session=;/);
  // Buyer session cookie itself is stateless JWT; re-login for later tests.
  cookies.buyer = (await login('buyer@estatelink.demo', 'DemoBuyer123')).cookie;
});

test('register validation: success, duplicate, short password, bad email', async () => {
  const created = await request(app).post('/api/auth/register')
    .send({ name: 'Test User', email: 'test.user@example.com', password: 'LongEnough123', contactPhone: '+92 300 9998887' })
    .expect(201);
  cookies.testUser = cookieFrom(created);
  assert.equal(created.body.user.role, 'user');

  await request(app).post('/api/auth/register')
    .send({ name: 'Duplicate', email: 'seller@estatelink.demo', password: 'LongEnough123' })
    .expect(409);
  await request(app).post('/api/auth/register')
    .send({ name: 'Short Pass', email: 'short@example.com', password: '1234567' })
    .expect(400);
  await request(app).post('/api/auth/register')
    .send({ name: 'Bad Email', email: 'not-an-email', password: 'LongEnough123' })
    .expect(400);
});

test('profile update, duplicate email guard, avatar upload, password change', async () => {
  const updated = await request(app).patch('/api/auth/me').set('Cookie', cookies.testUser)
    .send({ name: 'Test User Updated', contactPhone: '+92 321 1112223' }).expect(200);
  assert.equal(updated.body.user.name, 'Test User Updated');

  await request(app).patch('/api/auth/me').set('Cookie', cookies.testUser)
    .send({ email: 'buyer@estatelink.demo' }).expect(409);
  await request(app).patch('/api/auth/me').set('Cookie', cookies.testUser)
    .send({ avatarUrl: 'javascript:alert(1)' }).expect(400);

  const upload = await request(app).post('/api/uploads').set('Cookie', cookies.testUser)
    .attach('images', PNG, 'avatar.png').expect(201);
  const withAvatar = await request(app).patch('/api/auth/me').set('Cookie', cookies.testUser)
    .send({ avatarUrl: upload.body.images[0] }).expect(200);
  assert.equal(withAvatar.body.user.avatarUrl, upload.body.images[0]);

  await request(app).patch('/api/auth/me').set('Cookie', cookies.testUser)
    .send({ password: 'NewPassword456' }).expect(200);
  await request(app).post('/api/auth/login')
    .send({ email: 'test.user@example.com', password: 'LongEnough123' }).expect(401);
  cookies.testUser = (await login('test.user@example.com', 'NewPassword456')).cookie;
});

test('contact details are gated to signed-in users', async () => {
  const listings = await request(app).get('/api/listings?limit=1').expect(200);
  const id = listings.body.listings[0].id;
  const guest = await request(app).get(`/api/listings/${id}`).expect(200);
  assert.equal(guest.body.contactVisible, false);
  assert.equal(guest.body.listing.owner.contactPhone, undefined);
  assert.equal(guest.body.listing.owner.email, undefined);

  const signedIn = await request(app).get(`/api/listings/${id}`)
    .set('Cookie', cookies.buyer).expect(200);
  assert.equal(signedIn.body.contactVisible, true);
  assert.match(signedIn.body.listing.owner.contactPhone, /^\+92/);
});

test('listing create validation: auth, image count 0/6/7, discount, status, caps', async () => {
  await request(app).post('/api/listings').send(listingPayload()).expect(401);
  await request(app).post('/api/listings').set('Cookie', cookies.seller)
    .send(listingPayload({ images: [] })).expect(400);
  const seven = Array.from({ length: 7 }, (_, i) => `/seed/house-canal-${(i % 3) + 1}.svg`);
  await request(app).post('/api/listings').set('Cookie', cookies.seller)
    .send(listingPayload({ images: seven })).expect(400);
  await request(app).post('/api/listings').set('Cookie', cookies.seller)
    .send(listingPayload({ discountPrice: 45000 })).expect(400);
  await request(app).post('/api/listings').set('Cookie', cookies.seller)
    .send(listingPayload({ discountPrice: 99000 })).expect(400);
  await request(app).post('/api/listings').set('Cookie', cookies.seller)
    .send(listingPayload({ status: 'pending' })).expect(400);
  await request(app).post('/api/listings').set('Cookie', cookies.seller)
    .send(listingPayload({ bedrooms: 99 })).expect(400);
  await request(app).post('/api/listings').set('Cookie', cookies.seller)
    .send(listingPayload({ images: ['https://example.com/evil.jpg'] })).expect(400);

  const sixImages = [
    '/seed/house-canal-1.svg', '/seed/house-canal-2.svg', '/seed/house-canal-3.svg',
    '/seed/flat-gulberg-1.svg', '/seed/flat-gulberg-2.svg', '/seed/flat-gulberg-3.svg',
  ];
  const created = await request(app).post('/api/listings').set('Cookie', cookies.seller)
    .send(listingPayload({ images: sixImages })).expect(201);
  cookies.createdId = created.body.listing.id;
  assert.equal(created.body.listing.images.length, 6);
  // New seller listings start pending and are not public until approved.
  assert.equal(created.body.listing.approvalStatus, 'pending');
  await request(app).get(`/api/listings/${cookies.createdId}`).expect(404);
  await approveListing(cookies.createdId);
});

test('uploads: valid image, disguised file, too many files, guest, empty', async () => {
  const upload = await request(app).post('/api/uploads').set('Cookie', cookies.seller)
    .attach('images', PNG, 'home.png').expect(201);
  assert.match(upload.body.images[0], /^\/uploads\//);
  await request(app).get(upload.body.images[0]).expect(200);

  await request(app).post('/api/uploads').set('Cookie', cookies.seller)
    .attach('images', Buffer.from('<script>alert(1)</script>'), {
      filename: 'evil.png', contentType: 'image/png',
    }).expect(400);

  let tooMany = request(app).post('/api/uploads').set('Cookie', cookies.seller);
  for (let i = 0; i < 7; i += 1) tooMany = tooMany.attach('images', PNG, `home-${i}.png`);
  await tooMany.expect(400);

  await request(app).post('/api/uploads').attach('images', PNG, 'home.png').expect(401);
  await request(app).post('/api/uploads').set('Cookie', cookies.seller).field('note', 'no files').expect(400);
});

test('ownership: non-owner cannot edit, delete, or change status (403)', async () => {
  const id = cookies.createdId;
  await request(app).patch(`/api/listings/${id}`).set('Cookie', cookies.buyer)
    .send(listingPayload({ title: 'Buyer should not edit this' })).expect(403);
  await request(app).delete(`/api/listings/${id}`).set('Cookie', cookies.buyer)
    .send({}).expect(403);
  await request(app).patch(`/api/listings/${id}/status`).set('Cookie', cookies.buyer)
    .send({ status: 'sold' }).expect(403);

  const edited = await request(app).patch(`/api/listings/${id}`).set('Cookie', cookies.seller)
    .send(listingPayload({ title: 'Edited test family home' })).expect(200);
  assert.equal(edited.body.listing.title, 'Edited test family home');
  // Owner edit sends the listing back for approval; admin re-approves it.
  assert.equal(edited.body.listing.approvalStatus, 'pending');
  await approveListing(id);

  const mine = await request(app).get('/api/listings/mine').set('Cookie', cookies.seller).expect(200);
  assert.ok(mine.body.listings.some((item) => item.id === id));
  const buyerMine = await request(app).get('/api/listings/mine').set('Cookie', cookies.buyer).expect(200);
  assert.ok(buyerMine.body.listings.every((item) => item.id !== id));
});

test('status change by owner, invalid status, status filter reflects change', async () => {
  const id = cookies.createdId;
  const reserved = await request(app).patch(`/api/listings/${id}/status`)
    .set('Cookie', cookies.seller).send({ status: 'reserved' }).expect(200);
  assert.equal(reserved.body.listing.status, 'reserved');
  await request(app).patch(`/api/listings/${id}/status`)
    .set('Cookie', cookies.seller).send({ status: 'pending' }).expect(400);

  const filtered = await request(app).get('/api/listings?status=reserved&limit=24').expect(200);
  assert.ok(filtered.body.listings.some((item) => item.id === id));

  await request(app).patch(`/api/listings/${id}/status`)
    .set('Cookie', cookies.seller).send({ status: 'available' }).expect(200);
});

test('favourites: seeded saves, toggle on/off, isolation, guest blocked', async () => {
  await request(app).get('/api/listings/favourites').expect(401);
  await request(app).post(`/api/listings/${cookies.createdId}/favourite`).send({}).expect(401);

  const seeded = await request(app).get('/api/listings/favourites')
    .set('Cookie', cookies.buyer).expect(200);
  assert.equal(seeded.body.listings.length, 2);

  const sellerFavs = await request(app).get('/api/listings/favourites')
    .set('Cookie', cookies.seller).expect(200);
  assert.equal(sellerFavs.body.listings.length, 0);

  const on = await request(app).post(`/api/listings/${cookies.createdId}/favourite`)
    .set('Cookie', cookies.buyer).send({}).expect(200);
  assert.equal(on.body.isFavourite, true);
  const detail = await request(app).get(`/api/listings/${cookies.createdId}`)
    .set('Cookie', cookies.buyer).expect(200);
  assert.equal(detail.body.listing.isFavourite, true);

  const off = await request(app).post(`/api/listings/${cookies.createdId}/favourite`)
    .set('Cookie', cookies.buyer).send({}).expect(200);
  assert.equal(off.body.isFavourite, false);
  assert.ok(!off.body.favouriteIds.includes(cookies.createdId));
});

test('deleting a listing removes it from favourites', async () => {
  const created = await request(app).post('/api/listings').set('Cookie', cookies.seller)
    .send(listingPayload({ title: 'Soon to be deleted home' })).expect(201);
  const id = created.body.listing.id;
  await approveListing(id);
  await request(app).post(`/api/listings/${id}/favourite`)
    .set('Cookie', cookies.buyer).send({}).expect(200);
  await request(app).delete(`/api/listings/${id}`).set('Cookie', cookies.seller)
    .send({}).expect(200);
  await request(app).get(`/api/listings/${id}`).expect(404);
  const favs = await request(app).get('/api/listings/favourites')
    .set('Cookie', cookies.buyer).expect(200);
  assert.ok(favs.body.listings.every((item) => item.id !== id));
  assert.ok(!favs.body.favouriteIds.includes(id));
});

test('admin-lite is server-enforced with summary, users, listings', async () => {
  await request(app).get('/api/admin/summary').expect(401);
  await request(app).get('/api/admin/summary').set('Cookie', cookies.seller).expect(403);
  await request(app).get('/api/admin/users').set('Cookie', cookies.buyer).expect(403);

  const summary = await request(app).get('/api/admin/summary')
    .set('Cookie', cookies.admin).expect(200);
  assert.ok(summary.body.users >= 4);
  assert.ok(summary.body.listings >= 15);
  assert.equal(summary.body.byStatus.reserved, 1);
  assert.equal(summary.body.byStatus.sold, 1);
  assert.equal(summary.body.byStatus.rented, 1);
  assert.equal(typeof summary.body.pendingApprovals, 'number');
  assert.equal(summary.body.byApproval.pending, summary.body.pendingApprovals);

  const users = await request(app).get('/api/admin/users')
    .set('Cookie', cookies.admin).expect(200);
  const buyer = users.body.users.find((user) => user.email === 'buyer@estatelink.demo');
  assert.equal(buyer.favouritesCount, 2);

  const listings = await request(app).get('/api/admin/listings')
    .set('Cookie', cookies.admin).expect(200);
  assert.ok(listings.body.listings.length >= 15);
});

test('admin can delete a listing and a user (cascade); cannot delete self', async () => {
  const temp = await request(app).post('/api/auth/register')
    .send({ name: 'Temp Owner', email: 'temp.owner@example.com', password: 'LongEnough123' })
    .expect(201);
  const tempCookie = cookieFrom(temp);
  const listing = await request(app).post('/api/listings').set('Cookie', tempCookie)
    .send(listingPayload({ title: 'Temp owner listing' })).expect(201);

  await request(app).delete(`/api/admin/users/${temp.body.user.id}`)
    .set('Cookie', cookies.admin).send({}).expect(200);
  await request(app).get(`/api/listings/${listing.body.listing.id}`).expect(404);

  const adminMe = await request(app).get('/api/auth/me').set('Cookie', cookies.admin).expect(200);
  await request(app).delete(`/api/admin/users/${adminMe.body.user.id}`)
    .set('Cookie', cookies.admin).send({}).expect(400);
  await request(app).delete('/api/admin/users/not-an-id')
    .set('Cookie', cookies.admin).send({}).expect(404);
});

test('Google endpoint: configured by default, invalid token 401, no fake login', async () => {
  delete process.env.GOOGLE_CLIENT_ID;
  await request(app).post('/api/auth/google')
    .send({ credential: 'x'.repeat(40) }).expect(401);

  process.env.GOOGLE_CLIENT_ID = 'test-client-id.apps.googleusercontent.com';
  try {
    await request(app).post('/api/auth/google').send({}).expect(400);
    await request(app).post('/api/auth/google')
      .send({ credential: 'a'.repeat(40) }).expect(401);
    // Well-formed JWT shape but wrong audience/issuer: rejected locally.
    const fakePayload = Buffer.from(JSON.stringify({
      aud: 'someone-else', iss: 'https://accounts.google.com',
      exp: Math.floor(Date.now() / 1000) + 3600, sub: '123', email: 'fake@example.com',
    })).toString('base64url');
    await request(app).post('/api/auth/google')
      .send({ credential: `header.${fakePayload}.signature` }).expect(401);
    // Expired token for the right audience: also rejected locally.
    const expiredPayload = Buffer.from(JSON.stringify({
      aud: 'test-client-id.apps.googleusercontent.com', iss: 'https://accounts.google.com',
      exp: Math.floor(Date.now() / 1000) - 60, sub: '123', email: 'fake@example.com',
    })).toString('base64url');
    await request(app).post('/api/auth/google')
      .send({ credential: `header.${expiredPayload}.signature` }).expect(401);
  } finally {
    delete process.env.GOOGLE_CLIENT_ID;
  }
});

test('security edges: JSON 404s, missing uploads, content-type, malformed JSON', async () => {
  const unknown = await request(app).get('/api/does-not-exist').expect(404);
  assert.match(unknown.headers['content-type'], /application\/json/);
  await request(app).get('/uploads/definitely-missing.png').expect(404);
  await request(app).get('/seed/definitely-missing.svg').expect(404);
  await request(app).get('/api/listings/not-an-id').expect(404);

  await request(app).post('/api/auth/login')
    .set('Content-Type', 'text/plain').send('email=x').expect(415);
  await request(app).post('/api/auth/login')
    .set('Content-Type', 'application/json').send('{"bad":').expect(400);
});

test('delete account cascades listings and favourites; session dies', async () => {
  const listing = await request(app).post('/api/listings').set('Cookie', cookies.testUser)
    .send(listingPayload({ title: 'Account deletion cascade home' })).expect(201);
  const id = listing.body.listing.id;
  await approveListing(id);
  await request(app).post(`/api/listings/${id}/favourite`)
    .set('Cookie', cookies.buyer).send({}).expect(200);

  await request(app).delete('/api/auth/me').set('Cookie', cookies.testUser).send({}).expect(200);
  await request(app).get(`/api/listings/${id}`).expect(404);
  await request(app).get('/api/auth/me').set('Cookie', cookies.testUser).expect(401);
  const favs = await request(app).get('/api/listings/favourites')
    .set('Cookie', cookies.buyer).expect(200);
  assert.ok(!favs.body.favouriteIds.includes(id));
});
