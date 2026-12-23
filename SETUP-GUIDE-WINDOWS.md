# EstateLink — Windows Laptop Setup Guide (one-time)

This guide installs the two things EstateLink needs on Chief's Windows 11 laptop:
**Node.js** (runs the website server) and **MongoDB Community** (the database).
You do this **once**. After that, starting EstateLink is one double-click on
`Start-EstateLink.bat`, and the demo works **without internet**.

> Who does what: Cortana prepares the project folder and guides every step.
> Chief only clicks through the two installers below (they need his laptop and
> possibly an administrator prompt) and confirms what he sees on screen.
> Nothing here needs coding or typing commands.

## Before you start

- [ ] **Free space:** keep about **10 GB free** on drive C: (project + Node +
  MongoDB + tools). 5 GB is the bare minimum. Check: open **This PC** and look
  at the free space under **Local Disk (C:)**.
- [ ] Laptop plugged into the charger.
- [ ] Internet available for the two downloads (about 150–250 MB total).
  Internet is **not** needed afterwards for the offline demo.
- [ ] The `estatelink-app` folder copied onto the laptop (Cortana will provide it;
  put it somewhere simple like `C:\EstateLink` or the Desktop — avoid very long paths).

## Step 1 — Install Node.js LTS (about 5 minutes)

1. Open <https://nodejs.org> in the browser.
2. Click the big green **LTS** download button (the version marked
   "Recommended For Most Users" — Node 22 LTS or newer; EstateLink needs
   **20.19 or newer**). Do **not** pick "Current" if it offers a choice.
3. Open the downloaded `.msi` file.
4. Click **Next** → tick **I accept the terms** → **Next**.
5. Leave the install folder as shown → **Next**.
6. Leave the features as shown (Node.js runtime, npm package manager,
   Add to PATH) → **Next**.
7. On "Tools for Native Modules", leave the checkbox **unticked** → **Next**.
8. Click **Install**. If Windows asks for permission (User Account Control),
   click **Yes**.
9. Click **Finish**. Restart the laptop if the installer asks (it usually does not).

Check (optional, Cortana can verify): press `Win+R`, type `cmd`, press Enter,
type `node -v` and press Enter. You should see something like `v22.x.x`.
Type `npm -v` — you should see a version number too. Close the window.

## Step 2 — Install MongoDB Community (about 10 minutes)

1. Open <https://www.mongodb.com/try/download/community>.
2. Choose **Version:** the current release (8.x), **Platform:** Windows x64,
   **Package:** `msi`. Click **Download**.
3. Open the downloaded `.msi` file. Click **Next** → accept the licence → **Next**.
4. Choose **Complete** setup → **Next**.
5. **Important screen — "Service Configuration":** leave
   **"Install MongoDB as a Service"** ticked, service name **MongoDB**,
   and **"Run service as Network Service user"** selected. This makes the
   database start automatically with Windows. Click **Next**.
6. **MongoDB Compass** (a database viewer app): you may leave it ticked or
   untick it to save space — EstateLink does not need it. Click **Next**.
7. Click **Install**. If Windows asks for permission, click **Yes**.
8. Click **Finish**. The MongoDB service starts by itself.

Check (optional): press `Win+R`, type `services.msc`, press Enter. Find
**MongoDB** in the list — Status should say **Running** and Startup Type
**Automatic**. Close the window without changing anything.

## Step 3 — First start of EstateLink

1. Open the `estatelink-app` folder.
2. Double-click **`Start-EstateLink.bat`**.
3. First run only: it installs packages (needs internet, a few minutes) and
   builds the website. Watch the messages — each step says what it is doing.
4. If **Windows Firewall** asks about Node.js: tick **Private networks** and
   click **Allow access**. (This is what lets your phone open the site on the
   same Wi-Fi/hotspot. Do not allow Public networks.)
5. The browser opens at <http://localhost:5000> with the EstateLink home page
   and seeded homes. Sign in with a demo account from `README.md`
   (the sign-in page can fill them in with one click).
6. The start window also prints a phone address like `http://192.168.1.20:5000`.
   Connect your phone to the same Wi-Fi (or use a hotspot) and open that
   address on the phone to check the mobile view.
7. Keep the minimised **"EstateLink Server"** window open while demoing.
   Close that window to stop EstateLink.

## Every time after that

Double-click **`Start-EstateLink.bat`** → browser opens → demo. No internet needed.
Demo data (accounts, listings, saved homes, uploaded photos) stays saved in
MongoDB between restarts. `Reset-Demo-Data.bat` restores the original demo state
if rehearsals have changed it.

## If something goes wrong

- **"Node.js was not found"** — Node install did not finish, or the laptop needs
  a restart so Windows picks up the new PATH. Restart, then try again.
- **"MongoDB service was not found" / connection error in the server window** —
  MongoDB is not installed or its service is stopped. Open `services.msc`,
  find **MongoDB**, right-click → **Start**. If it is not in the list at all,
  redo Step 2 and make sure "Install MongoDB as a Service" stays ticked.
- **Firewall prompt never appeared and the phone cannot connect** — Windows
  may have blocked Node silently. Open **Windows Security → Firewall &
  network protection → Allow an app through firewall**, find **Node.js**,
  and tick **Private**. Also make sure both devices are on the same
  Wi-Fi/hotspot (university Wi-Fi often blocks phone-to-laptop traffic;
  a phone hotspot is the reliable option).
- **Antivirus complains about the .bat file** — the scripts only check for
  Node/MongoDB, run `npm install`/`npm run build` on first run, and start
  `node server\src\index.js`. Cortana can walk through the file line by line.
- **Port 5000 busy** — close the other program, or check whether EstateLink
  is already running at <http://localhost:5000>.

## What Cortana does vs what Chief does

| Task | Who |
|---|---|
| Build, test, package the project; write these guides | Cortana |
| Copy the project folder to the laptop, open the browser, check the demo | Cortana (paired PC) with Chief watching |
| Click through Node.js + MongoDB installers, approve admin/firewall prompts | Chief (his laptop, his permission) |
| Sign in to his own accounts if ever needed (Google/Atlas/host — online copy only) | Chief only; passwords/OTPs stay with him |
| Start EstateLink on viva day | Chief: one double-click |
