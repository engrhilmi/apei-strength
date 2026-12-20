# Strength Portal — Complete Guide Manual

A single reference for the whole product: what it is, how to build the copies you
sell, how licensing and hosting work, how to secure it, and how the people who
use it get their daily work done.

- **Part A — For you (the owner):** building, selling, licensing, hosting, security.
- **Part B — For your buyers (admins & staff):** setting up and using the app.

> Your source app lives in `index.html` and is never changed by any build. Every
> shareable copy is produced from it by the scripts in `build/`, which strip out
> your real data, your database key, and all organisation-specific wording.

---
---

# Part A — Owner's guide

## A1. The two kinds of copy

| | **Demo** | **Paid** |
|---|---|---|
| Purpose | Advertise to prospects | Deliver to a buyer |
| Data | ~240 made-up sample students, several sample schools | None — buyer enters their own |
| Rights | View-only (every screen opens, nothing saves) | Full Super Admin |
| Expiry | Baked-in date + online kill-switch | None (optional licence key) |
| Code | Readable | Obfuscated + copyright header |
| Database | Runs fully in the browser (no server) | Buyer's own Firebase (or one you host) |

Both are delivered the same way: a **Windows installer (.exe)** and an **Android
app (.apk)**.

## A2. Building a copy

You can build locally (Node 18+) or let GitHub do it (produces the EXE and APK).

### Locally

```bash
# Demo — several schools, 30-day trial, with an online kill-switch
node build/make-demo.js --dataset=multi --days=30 \
  --kill-url="https://YOURSITE/licenses.json" \
  --contact="Sales — 03xx-xxxxxxx"

# Demo — single school
node build/make-demo.js --dataset=single --days=30

# Paid — buyer connects their own Firebase
node build/make-full.js --owner="Your Company"

# Paid — you host it for them (bake their Firebase in)
node build/make-full.js --firebase=buyer-fb.json --owner="Your Company"
```

Output: `dist/demo-<dataset>/index.html` or `dist/full/index.html`.

### On GitHub (makes the EXE + APK)

**Actions → Build EXE + APK → Run workflow**, choose the options, run it, then
download `Strength-Portal-Setup.exe`, `Strength-Portal-Windows.zip` and
`Strength-Portal.apk` from the run's **Artifacts** or the **Releases** page.

Workflow inputs:

| Input | Applies to | Meaning |
|---|---|---|
| `variant` | both | `demo` or `full` |
| `dataset` | demo | `multi` or `single` sample data |
| `days` | demo | trial length |
| `kill_url` | both | URL of your hosted `licenses.json` (online kill-switch) |
| `contact` | both | who the lock/activation screen tells users to contact |
| `owner` | full | copyright name in the header |
| `firebase_config` | full | paste a buyer's Firebase JSON to bake hosting in |
| `license_secret` | full | require a licence key to activate (see A4) |

## A3. The online kill-switch

Lets you deactivate or expire any copy you've handed out, even after delivery.

1. Open `build/licence-manager.html` in a browser.
2. Each copy has a licence **id** (demo ids are printed by the build; paid-key ids
   appear automatically when you generate keys).
3. To stop a copy: **Revoke** it (or set an expiry) → **Download licenses.json** →
   upload it to the URL you used as `--kill-url` / `kill_url`.
4. The copy locks (demo) or deactivates (paid) the next time it is online. Offline,
   the baked-in trial date still applies to demos.

## A4. Licence keys & selling in bulk — "what key do I give them?"

By default a paid copy just runs (possession = licence). To require a **key** so a
buyer can't freely re-share the file:

1. **Build with a secret:**
   ```bash
   node build/make-full.js --owner="Your Company" \
     --license-secret="pick-a-long-secret-phrase" \
     --kill-url="https://YOURSITE/licenses.json"
   ```
   (Or fill `license_secret` in the GitHub workflow.)
2. **Generate the keys you sell:** open `build/licence-manager.html` →
   **"1 · Generate licence keys"** → paste the **same secret** → choose **how many
   copies** (1–1000 — this is bulk selling) → optional expiry date + customer note →
   **Generate**.
3. You get keys like `SP-5D5CC4B3-0-D37CE008`. **Download keys (CSV)** for your
   records and give one key to each buyer.
4. On first launch the paid copy shows an **Activate** screen. The buyer pastes the
   key once; it's checked on the device and the app opens with full rights.

Why it's safe:
- The key is verified with HMAC-SHA256 against your secret, which exists only inside
  the **obfuscated** build — buyers can't read it or mint their own keys.
- Every key's id is added to the Licence Manager list, so you can **revoke or expire
  one single copy** later through `licenses.json` (refunds, chargebacks, lapsed
  subscriptions).
- Use one secret for everything, or a different secret per customer/batch if you
  want a batch's keys to be useless in any other build.

## A5. Hosting options

- **Buyer brings their own cloud:** build without `--firebase`; on first run they
  paste their Firebase config on the *Connect your database* screen (one time).
- **You sell hosting:** create the Firebase project yourself (see Part B / B2),
  then build with `--firebase=buyer-fb.json` so their copy skips the Connect screen.
  Deploy the security rules to that project too (A6).

## A6. Security — do this before any real data

A fresh Firebase starts in **test mode**, open to the whole internet for ~30 days.
Never put real student data behind that. This repo ships ready-made rules:

- Firebase console → **Firestore Database → Rules** → delete what's there → paste
  the contents of [`firestore.rules`](../firestore.rules) → **Publish**.
- Or with the CLI: `firebase deploy --only firestore:rules` (`firebase.json`
  already points at the file).

They enforce: signed-in access only; Super-Admin-only accounts/roles/settings;
staff-only data writes; read-only viewers and QR guests can't write; and a first-run
bootstrap that closes itself after the first Super Admin is created.

## A7. Honest limits

- Obfuscation stops casual copying; no client-side app is uncrackable by an expert —
  the copyright/licence notice is your legal backstop.
- A baked-in date or an offline key check can be worked around by a determined user
  (device clock, local storage). The **online kill-switch** is the tamper-resistant
  layer, so set `--kill-url` on anything you sell.

---
---

# Part B — Buyer's guide (admins & staff)

## B1. Install

- **Windows:** run `Strength-Portal-Setup.exe` and follow the installer (or unzip
  `Strength-Portal-Windows.zip` and run the app inside — no install needed).
- **Android:** copy `Strength-Portal.apk` to the phone/tablet and open it; allow
  "install from unknown sources" when asked (normal for a direct-install app).

A paid copy may ask for a **licence key** on first launch — paste the key you were
given; it's only needed once per device.

## B2. Connect your database (paid copy, first run)

If your vendor didn't pre-set this, you'll see **Connect your database**:

1. Create a free Firebase project at <https://console.firebase.google.com>.
2. Turn on **Firestore Database** and **Authentication → Email/Password** (and
   **Anonymous** if you want QR guest access).
3. Project settings → **Your apps → Web app** → copy the `firebaseConfig` object.
4. Paste it into the Connect screen and click **Connect**.
5. **Apply the security rules** your vendor provided before entering real data.

Full step-by-step is in [`FIREBASE-SETUP.md`](FIREBASE-SETUP.md).

## B3. First-time setup = you become Super Admin

1. After connecting, **First-time setup** appears. Enter your name and pick a login
   + password. (A login like `admin` is stored as `admin@portal.local` internally —
   just remember the login name.)
2. That first account is the **Super Admin**. It starts with no schools.
3. Go to **Setup** to add your school(s), then create the other accounts.

## B4. Who can do what (roles)

| Role | Sees / does |
|---|---|
| **Super Admin** | Everything, including Setup, accounts and settings |
| **Head Office** | All schools; enters and reviews figures across the org |
| **Viewer** | Read-only across everything (for seniors/management) |
| **Principal** | Their own school's figures and students |
| **Clerk** | Day-to-day entry for their school |
| **Teacher** | Their class — attendance and student details |
| **Staff** | Other posts (e.g. a mail/notice role) |

Each person logs in with their own username + password and lands on the screen that
fits their job.

## B5. The main screens

- **Dashboard** — current strength (enrolment) at a glance, by school and section.
- **Students** — the student data bank: search, open a record, see full details.
- **Entries, Admissions & Transfers** — clerks/Head Office record class-wise counts,
  new-admission applications, the waiting list, and transfers between schools
  (approvals flow through here).
- **Day Care** — day-care figures, where used.
- **Fees** — fee heads and which category pays which rate.
- **Log** — an audit trail of changes.
- **Reports** — printable summaries and charts (e.g. section-wise strength, a
  category "Ready Reckoner", PDF charts).
- **Setup** (Super Admin) — schools, categories, accounts, branding, and app
  settings.

## B6. Everyday tasks

- **Add a school:** Setup → add its name, code and classes/sections.
- **Add a staff account:** Setup → Accounts → choose a role and the school it's tied
  to; the person then logs in with the username/password you set.
- **Enter strength:** a clerk opens the Entry tab and types the class-wise counts;
  Head Office / Super Admin can review and approve where approvals are on.
- **Student records:** add or edit on the Students / Entry screens; the data bank
  keeps the full record and a fast search index.
- **Categories:** Setup lets you define your own student categories (General,
  Sibling, Staff Child, Scholarship, etc.) and the order they appear in.
- **Reports:** open Reports, pick a layout, and print or save as PDF.
- **Guest access (QR):** where enabled, a QR pass gives a visitor a read-only look
  without an account.

## B7. Good habits

- Apply the security rules before real data (your vendor provides them).
- Give each person their own account; don't share logins.
- The app signs idle users out automatically after a while — expected behaviour.
- Use **Setup → Backup** (where available) to export a copy of your data regularly.

---

*Questions about building or selling are in Part A; questions about using the app
day-to-day are in Part B. For database setup specifically, see
[`FIREBASE-SETUP.md`](FIREBASE-SETUP.md); for a quick build/sell cheat-sheet, see
[`DISTRIBUTION.md`](DISTRIBUTION.md).*
