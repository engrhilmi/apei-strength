# Strength Portal

A ready-to-sell school **strength (enrolment) management** app — one file that runs
as a Windows program and an Android app, backed by the school's own cloud database.
It ships in three forms: a **demo** you give to prospects, a **paid** copy you sell,
and an **own** (personal) copy for your own use that keeps your real branding and
database. All copies of a given build sync live across laptop + phone through
Firebase — see **[docs/SYNC.md](docs/SYNC.md)**.

> **New here? You only need two things:** download the app below, and read
> **[docs/MANUAL.md](docs/MANUAL.md)** (the complete guide). Everything else in this
> repo is just the machinery that produces the downloads.

---

## ⬇️ Download the app

**Latest clean builds (use these):**

Windows is now a **lean Tauri build** (~2 MB installer / ~8 MB portable).

| | Windows | Android |
|---|---|---|
| **Demo** (view-only, sample data, for advertising) | [Installer](https://github.com/engrhilmi/apei-strength/releases/download/demo-build-34/Strength-Portal-Setup.exe) · [Portable](https://github.com/engrhilmi/apei-strength/releases/download/demo-build-34/Strength-Portal-portable.exe) | [APK](https://github.com/engrhilmi/apei-strength/releases/download/demo-build-34/Strength-Portal.apk) |
| **Paid** (full Super Admin, obfuscated) | [Installer](https://github.com/engrhilmi/apei-strength/releases/download/full-build-35/Strength-Portal-Setup.exe) · [Portable](https://github.com/engrhilmi/apei-strength/releases/download/full-build-35/Strength-Portal-portable.exe) | [APK](https://github.com/engrhilmi/apei-strength/releases/download/full-build-35/Strength-Portal.apk) |

**Your personal copy** (real Firebase + APEIs crest icon, syncs with your web app — [why](docs/SYNC.md)):

| | Windows | Android |
|---|---|---|
| **Own** (personal use) | [Installer](https://github.com/engrhilmi/apei-strength/releases/download/own-build-33/Strength-Portal-Setup.exe) · [Portable](https://github.com/engrhilmi/apei-strength/releases/download/own-build-33/Strength-Portal-portable.exe) | [APK](https://github.com/engrhilmi/apei-strength/releases/download/own-build-33/Strength-Portal.apk) |

- **Windows:** run `Strength-Portal-Setup.exe` to install, or `Strength-Portal-portable.exe` to run without installing.
- **Android:** download the `.apk` **in the phone's browser** (not WhatsApp — it corrupts APKs), then allow “install from unknown sources”.
- All other releases are older — see “Housekeeping” below.

---

## ▶️ Quick start

**Demo (for a prospect):** install → open → pick any role from the list to explore
every screen. It’s filled with made-up sample students and schools, saves nothing,
and shows a small DEMO badge. It expires on its baked-in date.

**Paid (for a buyer):**
1. Install and open. If the copy needs a **licence key**, paste the key you were given (once per device).
2. On the **Connect your database** screen, paste the buyer’s Firebase config (see [docs/FIREBASE-SETUP.md](docs/FIREBASE-SETUP.md)), or it’s pre-connected if you sold them hosting.
3. **Apply the security rules** ([firestore.rules](firestore.rules)) before real data.
4. The first account created becomes **Super Admin** → add schools and staff in **Setup**.

---

## 💼 Selling

- **Advertise** with the demo; **deliver** the paid copy after purchase.
- **Licence keys (optional):** build the paid copy with a secret, then generate the
  keys you hand to buyers — including **bulk** (many at once) — in
  **[build/licence-manager.html](build/licence-manager.html)**.
- **Remote off-switch:** revoke or expire any copy later via a hosted `licenses.json`.

Full step-by-step for all of this is in **[docs/MANUAL.md](docs/MANUAL.md)** (Part A).

---

## 🛠 Make a new copy (build)

Easiest — **GitHub → Actions → “Build EXE + APK” → Run workflow**, choose the
options, then download from the run’s Artifacts / the Releases page.

- **variant:** `demo`, `full` (paid), or `own` (your personal build — real Firebase
  + APEIs crest icon, nothing neutralised).
- **App icon:** `demo`/`full` use a neutral default icon; pass **`icon_url`** (a link
  to a square PNG) to brand a buyer's copy with their own logo. `own` always uses
  your APEIs crest.

Or locally (Node 18+):
```bash
node build/make-demo.js --dataset=multi --days=30      # demo
node build/make-full.js  --owner="Your Company"        # paid copy
```

---

## 📦 What’s in this repo

| Path | What it is |
|---|---|
| `index.html` | The live source app (never shipped as-is; builds are made from it) |
| `build/make-demo.js` / `make-full.js` | Produce the demo / paid copies |
| `build/neutralize.js` | Strips all organisation-specific wording for shareable builds |
| `build/stage.js` · `build/apk-icon.js` · `build/assets/` | App-icon pipeline (neutral default + APEIs crest; resizes a chosen icon into each build) |
| `build/licence-manager.html` | Generate licence keys (incl. bulk) and the revocation file |
| `firestore.rules` / `firebase.json` | Database security rules (per-school isolation) to deploy |
| `test/rules/` | Emulator tests that verify the per-school security rules |
| `packaging/tauri` · `packaging/capacitor` · `packaging/electron` | Windows (Tauri, lean native), Android/iOS (Capacitor); Electron kept as fallback |
| `docs/MANUAL.md` | **The complete guide (owner + buyer)** |
| `docs/DISTRIBUTION.md` · `docs/FIREBASE-SETUP.md` · `docs/SYNC.md` | Build cheat-sheet · database setup · how devices sync |
| `docs/ONBOARD-SCHOOL.md` · `docs/IOS.md` · `docs/NEW-APP-PROMPT.md` | Add a school checklist · iOS requirements · reusable prompt for your next app |
| `docs/UPDATES.md` | **How to issue updates to installed apps** (banner, Android keystore, Tauri updater, Capgo OTA) |
| `.github/workflows/build.yml` | Main build: Windows EXE (Tauri) + Android APK (release-signed when keystore secrets are set) |
| `.github/workflows/ios.yml` · `.github/workflows/ota.yml` | iOS scaffold · push Capgo OTA update |

---

## Transfer workflow update (v6.1.0 — deployment package)

Internal parent transfer requests now require the sending school to verify the
existing on-roll student, the receiving school to allot a section and new Adm No,
and a DQ approval before both strength changes are committed together. Requests
from outside the portal retain direct admission. DQ Return sends the transfer
back to the receiving school for correction. Old releases listed above do not
contain this change.

Local regression checks (no live database): `node test/linked-transfer.test.cjs`.
The merged production rules passed 84 local emulator checks; Node passed 13 and the isolated Chromium
role workflow passed. A completed linked transfer is final; use a new transfer
for subsequent movement. **Build all Strength Portal editions (Windows + Android)**
automatically reruns the checks and produces six artifact groups on a main push.
Native build execution and production deployment are not part of this package.
See `docs/HANDOFF.md` for verification limits and the release checklist.

## 🧹 Housekeeping

Current builds are **demo-build-34**, **full-build-35** and **own-build-33** (lean
Tauri Windows + APK, with the dashboard date picker, dashboard printing, version
in the menu, and the fixed in-app user guide). Everything earlier is superseded.
To remove the old ones, run this on your own computer (with the GitHub CLI signed in):

```bash
for t in own-build-30 demo-build-31 full-build-32; do gh release delete "$t" --repo engrhilmi/apei-strength --cleanup-tag --yes; done
```

Or delete them by hand on the **Releases** page.

## Demonstration feedback update (v6.2.0)

- Attendance: school/section-head teacher marking oversight distinguishes personal markings, alternate markers and missing markings; teachers see their own date status. Monthly register/sheet outputs preview before printing or exporting. The attendance-only approval exemption records authorised output requests in **Attendance → Output history** and **Log → Prints & downloads**; ordinary report approval and explicit print/download permissions remain.
- Past-date dashboard: movement is the selected calendar day, not the current period. Strength, authorised/deficit, transfers, attendance and confirmations use date-bounded records. Snapshot-only values use a labelled recorded snapshot. Missing historical values are marked unavailable rather than populated with today's values. More aggregates are captured automatically while Super Admin is online.
- Direct messaging: dropdown recipient, multi-select CC, replies, forwarding, camera and photo attachment; flag queue routed to concerned clerk, DQ and Super Admin. Super Admin can view all stored conversations. Recipients see the oversight notice. Existing broadcasts and optional section-head endorsement remain.
- The merged Firestore rules add minimal recipient directory, protected per-thread photos and attendance output logs. After deploying the files/rules, Super Admin's ordinary sign-in automatically populates the recipient directory. Normal application usage is enough; no separate migration or manual collection setup is needed.
- The automatic build workflow verifies the 13 linked-transfer unit checks, 127 Firebase emulator rule checks and both synthetic Chromium suites, then builds Windows/Android own, demo and paid variants. No production deploy or remote build is performed by this package itself.

## v6.3.0 — student attendance continuity and section-head permissions (24 Dec 2026)

- Section heads now have explicit school/class/section scope, not a wing-based fallback. Super Admin → Setup → Users & permissions → Edit class scope. Confirm each account's type and assigned sections; unassigned heads deliberately see no class records. Actual principals retain whole-school access.
- Head attendance workspace shows assigned teachers, who marked, own monthly registers, marking/amendment, attendance log and output history. Messaging remains available, including direct CC to the concerned section head.
- Attendance follows the permanent student document ID. Past class/school cells are purple and identify provenance; same-date duplicates count once. Source registers preserve their original pupil roster and (new records) name snapshots.
- Super Admin → Students → Attendance → Scan and backfill existing attendance. Run once after the upgrade; safely rerun where older registers or verified legacy promotion links need processing. A register without its original roster cannot establish every pupil's historical presence. No fabricated data.
- New collection: `attHistory/{studentId}~{YYYY-MM}`. Added to complete database backups. Publish the included merged rules before the new web app. Firebase usage for backfill and monthly history reads scales with recorded students and months.
- Fee-bill appearance and automated delivery: see `docs/FEE-BILL-FOLLOWUP.md`. Existing fee issuance is preserved; actual delivery is not enabled without the owner's sample and configured server-side providers.

## v6.4.0 — operations and one-click communication (24 Dec 2026)
- Name-to-message shortcuts across attendance and staff contact directory, using exact UIDs and editable attendance-context drafts.
- Firebase callable operations, verified parent portal, attendance absence alerts, monthly fee review / PDF / delivery queue, daily and monthly reports, and managed export schedule.
- All automated sending, billing and cloud backups require an owner-configured Firebase project and explicit activation. See [Operations setup and safeguards](docs/OPERATIONS-V64.md).
