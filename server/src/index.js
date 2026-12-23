import { createApp } from './app.js';
import { config } from './config.js';
import { connectDatabase } from './db.js';
import { seedDemoData } from './seed.js';

await connectDatabase();
// Demo accounts have published passwords, so never seed them on a public
// production deployment unless explicitly requested with SEED_DEMO_DATA=true.
const shouldSeed = !config.isProduction || process.env.SEED_DEMO_DATA === 'true';
if (shouldSeed) {
  const seeded = await seedDemoData();
  console.log(`[seed] demo users ready: ${seeded.users}; new listings: ${seeded.listingsCreated}`);
} else {
  console.log('[seed] skipped in production (set SEED_DEMO_DATA=true only for a private demo)');
}

const app = createApp();
app.listen(config.port, config.host, () => {
  console.log(`EstateLink running at http://localhost:${config.port}`);
  console.log(`Phone on same Wi-Fi/hotspot: http://<laptop-IP>:${config.port}`);
});
