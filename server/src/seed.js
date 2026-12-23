import { Listing } from './models/Listing.js';
import { User } from './models/User.js';
import { hashPassword } from './utils/password.js';

// Demonstration accounts only (documented in README). These are seeded demo
// credentials for the FYP presentation, not real personal accounts.
export const DEMO_USERS = [
  {
    name: 'Ayesha Khan', email: 'seller@estatelink.demo', password: 'DemoSeller123',
    contactPhone: '+92 300 1234567', role: 'user',
  },
  {
    name: 'Bilal Ahmed', email: 'buyer@estatelink.demo', password: 'DemoBuyer123',
    contactPhone: '+92 321 7654321', role: 'user',
  },
  {
    name: 'EstateLink Admin', email: 'admin@estatelink.demo', password: 'DemoAdmin123',
    contactPhone: '+92 333 0001112', role: 'admin',
  },
];

// title, city, address, type, price, discountPrice, offer, bedrooms,
// bathrooms, areaMarla, furnished, parking, status, image slug, owner, description
const LISTINGS = [
  ['Sunlit family house near Canal Road', 'Bahawalnagar', 'Canal Road, Bahawalnagar', 'sale', 18500000, 17250000, true, 4, 3, 10, false, true, 'available', 'house-canal', 'seller',
    'A bright 10-marla family house a short walk from Canal Road, with a front lawn, a wide drawing room and a rooftop mumty. Schools, the bazaar and the bus stop are all within a few minutes, and the ownership paperwork is clear and ready for transfer.'],
  ['Furnished apartment for young professionals', 'Lahore', 'Main Boulevard, Gulberg III, Lahore', 'rent', 85000, 75000, true, 2, 2, 5, true, true, 'available', 'flat-gulberg', 'seller',
    'A fully furnished two-bedroom apartment on Main Boulevard, Gulberg, ideal for professionals working nearby. Includes a fitted kitchen, backup power for lights and fans, lift access and one reserved parking space in the basement.'],
  ['Quiet corner home with courtyard', 'Bahawalpur', 'Model Town A, Bahawalpur', 'sale', 24000000, null, false, 5, 4, 14, false, true, 'available', 'house-modeltown', 'seller',
    'A corner house in Model Town A built around a private central courtyard that keeps the rooms cool in summer. Five bedrooms, a separate guest annexe and a mature garden make it a comfortable long-term family home.'],
  ['Student-friendly two-room portion', 'Bahawalnagar', 'College Road, Bahawalnagar', 'rent', 28000, null, false, 2, 1, 3, true, false, 'available', 'portion-college', 'buyer',
    'An affordable furnished upper portion on College Road, popular with students and young couples. Two rooms with attached bath, a small kitchen and a shared terrace; the college and main market are a five-minute walk away.'],
  ['Modern duplex with rooftop terrace', 'Islamabad', 'Street 12, F-11/2, Islamabad', 'sale', 68500000, 64900000, true, 5, 5, 12, true, true, 'reserved', 'duplex-f11', 'seller',
    'A modern duplex in F-11/2 with double-height living space, a rooftop terrace facing the Margalla Hills and a basement media room. Currently reserved for a buyer; join the waitlist by contacting the owner.'],
  ['Bright rental home near university', 'Multan', 'Bosan Road, Multan', 'rent', 55000, null, false, 3, 2, 7, false, true, 'available', 'home-bosan', 'seller',
    'A well-kept three-bedroom rental on Bosan Road near the university, with a car porch, store room and a small back lawn. Gas, water and electricity connections are active and the street is quiet and family-friendly.'],
  ['Compact city flat with lift access', 'Karachi', 'Clifton Block 5, Karachi', 'rent', 120000, 110000, true, 3, 3, 6, true, true, 'available', 'flat-clifton', 'seller',
    'A furnished three-bedroom flat in Clifton Block 5 with lift access, sea breeze and 24-hour security. The building has a standby generator, a residents gym and covered parking for one car.'],
  ['New-build house in a gated street', 'Faisalabad', 'Canal Expressway, Faisalabad', 'sale', 31500000, null, false, 4, 4, 10, false, true, 'available', 'house-canal-express', 'seller',
    'A newly built 10-marla house in a gated street off Canal Expressway, finished with imported fittings and a designer kitchen. Four master bedrooms, a double-height lobby and a servant quarter with separate entrance.'],
  ['Traditional haveli-style family residence', 'Bahawalpur', 'Satellite Town, Bahawalpur', 'sale', 19800000, 18900000, true, 6, 4, 16, false, true, 'available', 'haveli-satellite', 'seller',
    'A haveli-style residence in Satellite Town with arched verandas, high ceilings and a shaded inner courtyard. Six bedrooms across two wings suit a large or joint family, and the structure has been recently renovated.'],
  ['Family home near Islamia University', 'Bahawalpur', 'University Road, Bahawalpur', 'rent', 65000, null, false, 4, 3, 9, false, true, 'available', 'house-university', 'buyer',
    'A four-bedroom house on University Road, convenient for faculty and families connected with Islamia University. Includes a drawing room with separate entrance, a wide car porch and a back lawn for children.'],
  ['Corner house with basement in DHA', 'Lahore', 'DHA Phase 6, Lahore', 'sale', 54000000, 51500000, true, 5, 6, 20, true, true, 'available', 'house-dha', 'seller',
    'A one-kanal corner house in DHA Phase 6 with a finished basement, home theatre wiring and a landscaped side lawn. Five master bedrooms, a double kitchen and a rooftop barbecue terrace complete the home.'],
  ['Budget flat near Saddar', 'Rawalpindi', 'Saddar, Rawalpindi', 'rent', 38000, null, false, 2, 1, 4, true, false, 'available', 'flat-saddar', 'buyer',
    'A practical furnished two-bedroom flat near Saddar, close to markets, banks and public transport. Best suited to a small family or working couple who want a central location without a high rent.'],
  ['Spacious home on Haroonabad Road', 'Bahawalnagar', 'Haroonabad Road, Bahawalnagar', 'sale', 27500000, null, false, 5, 4, 24, false, true, 'sold', 'house-haroonabad', 'seller',
    'A spacious 24-marla home on Haroonabad Road with a large front garden and room for two cars. This property has been sold through EstateLink and is kept here as a completed-listing example.'],
  ['Cozy upper portion in Model Town', 'Lahore', 'Model Town Link Road, Lahore', 'rent', 45000, null, false, 3, 2, 6, true, false, 'rented', 'portion-modeltown', 'buyer',
    'A cozy furnished upper portion on Model Town Link Road with a private terrace and independent entrance. This portion is currently rented; contact the owner to ask about future availability.'],
];

export async function seedDemoData() {
  // Seed only into an empty database so deleted demo records do not resurrect.
  if (await User.countDocuments() > 0) {
    return { users: await User.countDocuments(), listingsCreated: 0, skipped: true };
  }
  const users = {};
  for (const demo of DEMO_USERS) {
    users[demo.email] = await User.create({
      name: demo.name,
      email: demo.email,
      passwordHash: await hashPassword(demo.password),
      contactPhone: demo.contactPhone,
      role: demo.role,
    });
  }
  const owners = {
    seller: users['seller@estatelink.demo'],
    buyer: users['buyer@estatelink.demo'],
  };
  const created = [];
  for (const [index, item] of LISTINGS.entries()) {
    const [title, city, address, type, price, discountPrice, offer, bedrooms, bathrooms,
      areaMarla, furnished, parking, status, image, ownerKey, description] = item;
    // Stagger creation times so "newest first" ordering looks natural.
    const createdAt = new Date(Date.now() - (LISTINGS.length - index) * 36 * 60 * 60 * 1000);
    const listing = await Listing.create({
      title,
      city,
      address,
      type,
      price,
      discountPrice,
      offer,
      bedrooms,
      bathrooms,
      areaMarla,
      furnished,
      parking,
      status,
      // Seeded demo listings are pre-approved so the demo homepage is full.
      approvalStatus: 'approved',
      description: `${description} (Seeded demonstration listing for the EstateLink FYP.)`,
      images: [`/seed/${image}-1.svg`, `/seed/${image}-2.svg`, `/seed/${image}-3.svg`],
      owner: owners[ownerKey]._id,
      createdAt,
      updatedAt: createdAt,
    });
    created.push(listing);
  }
  // Buyer starts with two saved homes so the favourites demo works instantly.
  owners.buyer.favourites = [created[0]._id, created[1]._id];
  await owners.buyer.save();
  return { users: Object.keys(users).length, listingsCreated: created.length };
}

export async function resetDemoData() {
  await Listing.deleteMany({});
  await User.deleteMany({});
  return seedDemoData();
}
