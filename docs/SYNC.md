# How syncing works (every version, every device)

Short version: **the app has no sync engine of its own — Firebase (Firestore) is
the sync engine.** Every install that points at the *same* Firebase project sees
the *same* live data, in real time, no matter whether it's the web app, the
Windows EXE, or the Android APK, and no matter whether it's on a laptop or a
phone. Two installs that point at *different* Firebase projects never see each
other's data. Demo installs point at *nothing* and so never sync at all.

So "will they sync?" always reduces to one question: **do they share a Firebase
project?**

---

## The three versions

| Version | Backend | Syncs across devices? | Who it's for |
|---|---|---|---|
| **Demo** | none (browser `localStorage`) | **No.** Data lives only in that one browser/app, on that one device. Clearing storage wipes it. | Trying it out, showing it off |
| **Full (sellable)** | the **buyer's own** Firebase | **Yes** — across all of the buyer's devices that use the buyer's Firebase | Customers you sell/share it to |
| **Own (personal)** | **your** real Firebase (baked in) | **Yes** — across all *your* devices | You |

### Demo
- No backend. Nothing leaves the device. Each demo install is its own island.
- Laptop demo and phone demo do **not** sync — by design (it's a trial).

### Full (what a buyer gets)
- The buyer connects it to **their own** Firebase project (either baked in at
  build time via the `firebase_config` input, or entered in-app on first run).
- Every device the buyer installs it on, pointed at **their** Firebase, syncs
  together live. Their data is theirs; it never touches yours.

### Own (your personal build)
- Built from `index.html` **unmodified** — it keeps your real Firebase config and
  your APEIs branding/crest.
- This is the key point for you: **your web app and your EXE and your APK already
  share one Firebase project** (the one baked into `index.html`). So they
  automatically sync — the native builds are just another window onto the exact
  same data your web app uses.

---

## Your situation (web app now → EXE + APK)

You're using the web app personally today. When you switch to your own EXE
(laptop) and APK (phone):

1. Build the **`own`** variant (Actions → Build EXE + APK → variant = `own`).
2. Install the EXE on your laptop and the APK on your phone.
3. Sign in with the **same account** you use on the web app.

Because all three (web, EXE, APK) carry the **same baked-in Firebase config**,
they are the same client talking to the same database. Change the strength of a
school on your phone → it appears on your laptop EXE and in the web app within a
second, and vice-versa. There is nothing extra to "turn on" — sync is automatic
and real-time.

> One account, one Firebase project = one synchronised set of data everywhere.

---

## What actually moves the data (plain terms)

- Firestore holds the live data in the cloud. Each client keeps an **open
  real-time connection** and gets pushed changes as they happen (not polling).
- **Offline:** the app keeps working offline; edits queue locally and upload
  automatically when the connection returns (last-write-wins per field, as
  Firestore does). So a flaky phone signal doesn't lose work.
- **Auth:** who can see/change what is decided by the signed-in user's **role**
  (superadmin / hq / viewer / principal / clerk / teacher / staff) enforced by
  the Firestore security rules — not by which device or build they're on.

---

## Common questions

**"If I share the APK with a colleague, will they see my data?"**
Only if they sign in to *your* Firebase with an account you created for them. The
APK is just a client; access is still controlled by login + role.

**"Can a buyer's data leak into mine?"**
No. A buyer's build points at the buyer's Firebase. Different project = fully
separate database.

**"Do I need to host anything for sync?"**
No. Firebase is the host. You only host something if you want the optional online
"kill-switch" (`licenses.json`) for demo/full trials — that's unrelated to sync.

**"Does the demo ever sync if I log in?"**
No. The demo has no backend at all; login is simulated. It's a sandbox.
