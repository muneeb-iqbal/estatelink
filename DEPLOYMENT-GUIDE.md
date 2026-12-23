# EstateLink — Online Deployment Guide (backup copy)

The **laptop copy is the primary viva demo** (works offline). This guide prepares
the **online backup**: one Node service (API + built React client on a single port)
on Render, a MongoDB Atlas database, and Google sign-in. Nothing here is deployed
yet — deployment needs Chief's own accounts, listed in the checklist below.
**No live link exists until these steps are done; do not claim one before then.**

> Free-tier warning: Render's free web service **sleeps after ~15 minutes** of no
> traffic and takes roughly **30–60 seconds to wake** on the next visit. Before any
> viva/demo where the online copy might be shown, open the site a few minutes early
> to wake it, and never rely on it as the only path — university internet is
> unreliable, which is exactly why the laptop copy exists.

## What you need (Chief signs in himself; passwords/OTPs stay with him)

- [ ] A **GitHub** account with this project pushed to a repository (Render deploys from it)
- [ ] A **MongoDB Atlas** account (free M0 cluster is enough)
- [ ] A **Google account** for Google Cloud Console (Google sign-in client ID)
- [ ] A **Render** account (free tier)

Cortana guides each screen one-to-one; Chief only signs in and approves.

## Step 1 — MongoDB Atlas database

1. Sign in at <https://cloud.mongodb.com> → **Create** a free **M0** cluster
   (choose a region near Pakistan, e.g. Mumbai/Singapore if offered).
2. **Database Access** → add a database user with a strong password
   (save it in a password manager, not in chat).
3. **Network Access** → **Add IP Address** → **Allow access from anywhere**
   (`0.0.0.0/0`). Render free tier has no fixed IP, so this is required;
   the database is still protected by the username/password.
4. **Database → Connect → Drivers** → copy the connection string. It looks like
   `mongodb+srv://<user>:<password>@cluster0.xxxxx.mongodb.net/estatelink`.
   Replace `<password>` with the real one and make sure the database name
   (`/estatelink`) is at the end. This is your `MONGODB_URI`.

Demo seeding is OFF in production by default, because the demo accounts have
published passwords and must never exist on a public site. The online copy
starts empty; register a fresh account to test it. Only for a private,
non-public demo may you set SEED_DEMO_DATA=true, and remove it afterwards.

## Step 2 — Google sign-in client ID

EstateLink uses **Google Identity Services**: the browser gets a Google ID token,
our server verifies it with Google (`POST /api/auth/google`) and only then issues
the normal EstateLink session cookie. No Firebase project is required.

1. Open <https://console.cloud.google.com> → create/select a project
   (e.g. `EstateLink FYP`).
2. **APIs & Services → OAuth consent screen** → User type **External** → app name
   `EstateLink`, support email = Chief's email → save. Add Chief's email as a
   **test user** while the app is in Testing mode (or publish the consent screen
   so any Google account can sign in — publishing may ask for verification for
   sensitive scopes; EstateLink only uses basic profile/email, so it is simple).
3. **APIs & Services → Credentials → Create credentials → OAuth client ID** →
   Application type **Web application**, name `EstateLink Web`.
4. **Authorized JavaScript origins** — add every origin the site will run on:
   - `https://<your-render-service>.onrender.com` (after Step 3 gives the URL)
   - `http://localhost:5000` (only if testing Google sign-in locally online)
   No redirect URI is needed for the ID-token button flow.
5. Copy the **Client ID** (ends with `.apps.googleusercontent.com`).
   It is used twice: `GOOGLE_CLIENT_ID` (server) and `VITE_GOOGLE_CLIENT_ID`
   (client build). The client secret is **not** used by this flow — do not put
   it in the repo or env.

If these variables are not set, the Google button is hidden and the API returns
an honest "not configured" message. Email/password always works.

## Step 3 — Render web service

1. Push this `estatelink-app` folder to GitHub (Cortana prepares the repo;
   `.env`, `node_modules`, `client/dist` and `data/` are git-ignored).
2. Sign in at <https://render.com> → **New → Blueprint** → select the repository.
   Render reads `render.yaml`: build `npm ci --include=dev && npm run build`,
   start `npm start`, health check `/api/health`.
3. When prompted, fill the secret env vars:
   - `MONGODB_URI` — Atlas string from Step 1
   - `GOOGLE_CLIENT_ID` — client ID from Step 2
   - `VITE_GOOGLE_CLIENT_ID` — same client ID
   - `JWT_SECRET` — Render generates it automatically (`generateValue: true`)
   - `NODE_ENV=production` is already set by the blueprint
4. Deploy. First build takes a few minutes. Open the service URL and check:
   home page loads, home page loads empty-state correctly, fresh registration works, Google button
   appears and signs in, `/api/health` returns `{"ok":true,...}`.
5. Go back to Google Cloud Console and make sure the exact Render origin
   (`https://<service>.onrender.com`, no trailing path) is in Authorized
   JavaScript origins — Google sign-in fails without it.

Changing `VITE_GOOGLE_CLIENT_ID` later requires a **redeploy** (it is baked into
the client at build time). Changing `GOOGLE_CLIENT_ID`/`MONGODB_URI` only needs
a restart.

## Known online limitations (state honestly)

- **Uploaded photos** are stored on the server's local disk (`data/uploads/`).
  Render free tier disk is **ephemeral**: uploads are lost on redeploy/restart.
  Seeded listing artwork is bundled and always works. For a permanent online
  copy, move uploads to cloud storage (e.g. Cloudinary or Firebase Storage)
  behind the same `POST /api/uploads` endpoint — the API shape already allows it.
- **Free-tier sleep** (above): wake the site before showing it.
- Sessions are 24-hour JWT cookies with `Secure` + `SameSite=Lax` in production;
  HTTPS is provided by Render automatically.

## Environment variables summary

| Variable | Where | Purpose |
|---|---|---|
| `PORT` | host sets it | Single port for API + client (default 5000) |
| `MONGODB_URI` | Atlas | Database connection string (secret) |
| `JWT_SECRET` | Render generated | Session signing (secret, required in production) |
| `NODE_ENV` | `production` | Secure cookies; requires the two secrets above |
| `GOOGLE_CLIENT_ID` | Google Cloud | Server-side Google token verification |
| `VITE_GOOGLE_CLIENT_ID` | Google Cloud | Shows the Google button (build-time) |
