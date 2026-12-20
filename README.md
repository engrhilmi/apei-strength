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

| | Windows | Android |
|---|---|---|
| **Demo** (view-only, sample data, for advertising) | [Installer](https://github.com/engrhilmi/apei-strength/releases/download/demo-build-12/Strength-Portal-Setup.exe) · [Portable zip](https://github.com/engrhilmi/apei-strength/releases/download/demo-build-12/Strength-Portal-Windows.zip) | [APK](https://github.com/engrhilmi/apei-strength/releases/download/demo-build-12/Strength-Portal.apk) |
| **Paid** (full Super Admin, obfuscated) | [Installer](https://github.com/engrhilmi/apei-strength/releases/download/full-build-13/Strength-Portal-Setup.exe) · [Portable zip](https://github.com/engrhilmi/apei-strength/releases/download/full-build-13/Strength-Portal-Windows.zip) | [APK](https://github.com/engrhilmi/apei-strength/releases/download/full-build-13/Strength-Portal.apk) |

**Your personal copy** (real Firebase + APEIs crest icon, syncs with your web app — [why](docs/SYNC.md)):

| | Windows | Android |
|---|---|---|
| **Own** (personal use) | [Installer](https://github.com/engrhilmi/apei-strength/releases/download/own-build-14/Strength-Portal-Setup.exe) · [Portable zip](https://github.com/engrhilmi/apei-strength/releases/download/own-build-14/Strength-Portal-Windows.zip) | [APK](https://github.com/engrhilmi/apei-strength/releases/download/own-build-14/Strength-Portal.apk) |

- **Windows:** run `Strength-Portal-Setup.exe` (or unzip the portable zip and run the app inside).
- **Android:** open the `.apk` on the device and allow “install from unknown sources”.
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
| `.github/workflows/build.yml` | Main build: Windows EXE (Tauri) + Android APK |
| `.github/workflows/ios.yml` | iOS scaffold (needs an Apple account to ship) |

---

## 🧹 Housekeeping

Current builds are **demo-build-12**, **full-build-13** and **own-build-14**. Everything
earlier (`demo-build-8/10`, `full-build-9/11`) is superseded. To remove the old ones,
run this on your own computer (with the GitHub CLI signed in):

```bash
for t in demo-build-8 demo-build-10 full-build-9 full-build-11; do gh release delete "$t" --repo engrhilmi/apei-strength --cleanup-tag --yes; done
```

Or delete them by hand on the **Releases** page.
