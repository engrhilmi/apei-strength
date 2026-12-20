# Connecting the paid copy to a Firebase database

The paid (full) copy holds no data. On first launch it shows **"Connect your
database"**. Here's how to create a free Firebase project and connect it. One
project = one organisation's data. Takes about 5 minutes.

## 1. Create the project
1. Go to <https://console.firebase.google.com> and sign in with a Google account.
2. **Add project** → give it a name (e.g. `acme-strength`) → continue. Analytics
   is optional; you can turn it off.

## 2. Turn on Firestore (the database)
1. Left menu → **Build → Firestore Database → Create database**.
2. Choose a location (pick the closest region).
3. Start in **Test mode** to get going quickly, then **Create**.
   - Test mode lets the app read/write immediately. It is open for ~30 days.
   - Before you put in real data, lock it down — see step 6.

## 3. Turn on sign-in
1. Left menu → **Build → Authentication → Get started**.
2. **Sign-in method** tab → enable **Email/Password** (required — all logins use it).
3. *(Optional)* also enable **Anonymous** — only needed if you use the guest
   QR-code feature.

## 4. Get the config
1. Gear icon → **Project settings**.
2. Scroll to **Your apps** → click the **web** icon `</>` → register the app
   (any nickname; you don't need Hosting).
3. Copy the **`firebaseConfig`** object it shows — the block with `apiKey`,
   `authDomain`, `projectId`, `appId`, etc.

## 5. Connect
1. Open the app (EXE/APK). On the **Connect your database** screen, paste that
   `firebaseConfig` and click **Connect**.
2. The app saves it on that device and reloads. It won't ask again on that device.

## 6. First launch = you become Super Admin
1. After connecting, you'll see **First-time setup**. Enter your name and choose a
   login + password. (A login like `admin` becomes `admin@portal.local` behind the
   scenes — just remember the login name.)
2. That first account is created as **Super Admin**. It starts with **no schools**.
3. Go to **Setup** to add your schools, then create clerk / teacher / viewer
   accounts.

## 7. Lock down the database (before real data)
Test mode (step 2) is open to **anyone on the internet** for ~30 days — never put
real student data behind it. This repo ships ready-made rules in
[`firestore.rules`](../firestore.rules):

- **Firestore Database → Rules**, delete what's there, paste the contents of
  `firestore.rules`, and **Publish**. (Or, with the Firebase CLI:
  `firebase deploy --only firestore:rules` — `firebase.json` already points to the
  file.)

What they enforce:
- nothing is readable or writable unless signed in;
- only the Super Admin can create/change staff accounts, roles and app settings;
- any staff member can enter day-to-day data; read-only viewers and QR guests
  cannot write;
- the very first sign-in is allowed to bootstrap itself as Super Admin, then that
  loophole closes automatically.

## Selling hosting instead
If you set up the Firebase for a buyer yourself, you can **bake it in** so their
copy skips the Connect screen entirely:
```bash
node build/make-full.js --firebase=that-buyer-fb.json --owner="Your Company"
```
or run the GitHub build with the **firebase_config** input filled in. Remember to
deploy `firestore.rules` to that project too (step 7).
