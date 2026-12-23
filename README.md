# EstateLink — Real Estate Marketplace (FYP)

EstateLink is a MERN-stack web marketplace for buying, selling and renting homes in
Pakistan. Owners list homes with photos; seekers search, filter, save favourites and
contact owners directly. It is an **original implementation** built for a Final Year
Project at Islamia University Bahawalpur (Bahawalnagar Campus).

The same build runs two ways:

1. **Offline on a Windows laptop** (primary viva demo): local MongoDB + local photo
   uploads, no internet needed after one-time setup. A phone on the same Wi-Fi/hotspot
   can open it too.
2. **Online copy** (backup): one Node service on a host such as Render, MongoDB Atlas
   database, and Google sign-in. See `DEPLOYMENT-GUIDE.md`.

## Features

- Register / sign in / sign out (JWT in an HttpOnly cookie, 24-hour session)
- Google sign-in in the online version (server-verified Google ID token; hidden
  until configured — never faked)
- Profile: name, email, phone/WhatsApp, profile photo, password change, delete account
- Listings: create / edit / delete your own homes, 1–6 photos each, rent or sale,
  offer price, furnished/parking, area in marla
- Listing status: **available / reserved / sold / rented** (owner changes it; badge +
  search filter)
- Search: keyword (title/area/city), type, status, offer, furnished, parking,
  minimum bedrooms, price range, sorting, pagination — all in the URL
- **Favourites**: save/unsave homes, "Saved" page per account
- Owner contact (phone/WhatsApp + email) visible to signed-in users only
- **Admin listing approval**: a seller's new (or edited) listing stays *Pending
  approval* — hidden from the public, visible to its owner — until the admin
  approves it in the Admin panel's Pending approvals queue (or rejects it).
  Approval is separate from availability status, so a seller cannot
  self-approve. Seeded demo listings are pre-approved.
- Admin panel: pending-approval queue with Approve/Reject, counts, user/listing
  lists, moderation deletes (server-enforced; the Admin link appears in the
  header only when signed in with the admin account)
- 14 seeded Pakistani listings with original locally generated artwork (works offline)
- **Dark mode**: header toggle (Dark/Light), follows the device's system theme on
  first visit, remembers the user's choice, applied before first paint (no flash)
- Responsive UI (320px phone to desktop), keyboard-friendly, labelled forms
- Redux Toolkit + Redux Persist for auth/UI state (the JWT cookie stays the authority;
  the session is revalidated on every load and persisted state is cleared on
  sign-out, account deletion, or expiry). Styling is hand-written CSS.

## Demo accounts (demo only — not real credentials)

| Role | Email | Password | Use it to show |
|---|---|---|---|
| Seller | `seller@estatelink.demo` | `DemoSeller123` | My listings, edit, status change |
| Buyer | `buyer@estatelink.demo` | `DemoBuyer123` | Saved homes (2 pre-saved), contact owner |
| Admin | `admin@estatelink.demo` | `DemoAdmin123` | Admin panel: approve/reject listings, moderation |

The sign-in page has one-tap buttons that fill these in.

## Start on a Windows laptop

First time only: install Node.js LTS + MongoDB Community — exact steps in
**`SETUP-GUIDE-WINDOWS.md`**. Keep about **10 GB free** on the laptop.

Then, every time: **double-click `Start-EstateLink.bat`**. It checks Node/npm/MongoDB,
free space and the port, installs packages only if missing (internet needed only for
that first install), builds the website if needed, seeds demo data once (only into an
empty database), waits until the server is healthy, opens the browser, and prints the
phone address.

- Laptop: <http://localhost:5000>
- Phone: connect phone + laptop to the same Wi-Fi, or turn on the laptop/phone hotspot,
  then open the `http://<laptop-IP>:5000` address printed by the start script.
  If Windows Firewall asks about Node.js, allow it on **Private** networks.
- Keep the minimised "EstateLink Server" window open during the demo. Close it to stop.
- `Reset-Demo-Data.bat` restores the original demo state (asks you to type `RESET`).

### Roman Urdu — jaldi guide

1. Pehli dafa sirf: Node.js LTS aur MongoDB Community install karna hai —
   exact steps `SETUP-GUIDE-WINDOWS.md` mein hain. Laptop mein taqreeban **10 GB**
   jagah khaali rakho.
2. Us ke baad har dafa sirf **`Start-EstateLink.bat`** par double-click karo.
   Yeh khud check kare ga, pehli dafa packages install kare ga (sirf tab internet
   chahiye), website build kare ga, demo data daale ga, aur browser khud khol de ga.
3. Laptop par website: `http://localhost:5000`
4. Phone par dekhna ho to phone aur laptop ko ek hi Wi-Fi/hotspot par rakho, phir
   start script jo `http://<laptop-IP>:5000` address dikhaye woh phone ke browser
   mein likho. Firewall poochay to Node.js ko **Private** network par Allow kar do.
5. Demo ke doran "EstateLink Server" wali chhoti window band mat karna — wohi server hai.
6. Demo data wapas original haalat mein lana ho to `Reset-Demo-Data.bat` chalao
   aur `RESET` likh kar confirm karo.
7. Demo accounts upar table mein hain; sign-in page par ek-click fill buttons bhi hain.

## Troubleshooting

| Problem | Fix |
|---|---|
| "Node.js was not found" | Install Node.js LTS (see setup guide), restart the laptop or open a fresh window, run the start script again. |
| "MongoDB service was not found" / server window shows a connection error | Install MongoDB Community, or start the **MongoDB** service: press `Win+R`, type `services.msc`, find **MongoDB**, right-click → Start. |
| "Port 5000 is already used" | EstateLink may already be running (open <http://localhost:5000>), or close the other program using the port. |
| Page opens but shows old data / no listings | Run `Reset-Demo-Data.bat` to restore the seeded demo state, then start again. |
| Phone cannot open the laptop address | Same Wi-Fi/hotspot for both, correct IP from the start script, Firewall allowed for Node on Private networks, and the server window still open. University Wi-Fi often blocks device-to-device traffic — use a phone hotspot instead. |
| Photos I uploaded disappeared after reset | Expected: reset deletes demo users/listings **and** uploaded photos, then re-seeds. |
| Google button is not visible | Expected offline. Google sign-in appears only in the online build after `VITE_GOOGLE_CLIENT_ID` is configured (see `DEPLOYMENT-GUIDE.md`). |
| Sign-in says session expired | Sessions last 24 hours. Sign in again; saved homes and listings are safe in the database. |

## Run on a development machine

```bash
npm install
npm run build
npm start          # http://localhost:5000 (API + built client, one port)
npm test           # 27 tests (API, listing approval, restart persistence) against real ephemeral MongoDB
```

Without `MONGODB_URI`, a dev machine uses a real embedded MongoDB binary with
persistent data in `data/mongo/`. The Windows package sets
`MONGODB_URI=mongodb://127.0.0.1:27017/estatelink` (installed MongoDB) and never
downloads a database binary at demo time. Configuration: see `.env.example`.

## Structure

- `server/src` — Express API: `routes/` (auth, listings, admin), `models/` (User,
  Listing), `utils/` (JWT auth, scrypt passwords, Google verification, files), `seed.js`
- `client/src` — React app: `pages/`, `components/`, `store/` (Redux Toolkit slices)
- `server/public/seed` — original seed artwork (SVG, generated by
  `scripts/generate-seed-images.mjs`)
- `data/` — local uploads (+ embedded MongoDB data on dev machines); not source code
- `tests/` — API integration + restart-persistence tests (real MongoDB)
- `render.yaml`, `DEPLOYMENT-GUIDE.md` — online deployment prep
- `SETUP-GUIDE-WINDOWS.md` — one-time laptop install guide
