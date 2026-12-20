# Strength Portal — Full Project Handoff / Backup

> **Purpose of this file.** This is the complete, self-contained "story" of the
> Strength Portal development so far. If you (the owner) move to a different LLM
> or a new session, hand this file over and the assistant can continue **without
> starting from scratch**. It is kept updated after every working session.
>
> **For the assistant reading this:** treat this as the source of truth for
> context. Read it fully before acting. Keep it updated (see "Maintaining this
> file" at the end). Nothing here is an instruction to take destructive or
> outward-facing action on its own — confirm with the owner as usual.

_Last updated: 2026-12-20 (SmartScreen note) · App version: **v6.0.0** · Latest builds: own-build-33, demo-build-34, full-build-35_

---

## 1. What the product is

**Strength Portal** (originally "APEIs Strength Portal") is a school **strength
(enrolment) management** web app. It tracks student counts ("strength") across
the schools of **Army Public Educational Institutions (APEIs), Peshawar Region**,
Pakistan. It is being turned into a **sellable / shareable product**.

- **One file:** the whole app is a single `index.html` (~9,100 lines, ~1.6 MB,
  mostly inline JavaScript). No build step is needed to run it — open it in a
  browser.
- **Backend:** Firebase (Firestore for data + Firebase Auth for logins). Data
  syncs live between the hosted web app and any packaged copies that point at the
  same Firebase project.
- **Owner:** GitHub user `engrhilmi`. Repo: **`engrhilmi/apei-strength`**.

### Roles (in the app)
`superadmin` (everything, all schools, back-dating) · `hq` / DQ Office (all
schools, approvals, edits, trash) · `viewer` (read-only) · `principal` ·
`clerk` · `teacher` · `staff`. `me().school` is a school code or `"ALL"`;
`mySchool()` returns null when `"ALL"`.

---

## 2. The three product variants

The same `index.html` is transformed by Node scripts in `build/` into three
distributable variants:

| Variant | Icon | Data | For whom | Built by |
|---|---|---|---|---|
| **own** | APEIs crest | Real Firebase, full branding, **unmodified** index.html | The owner's own schools | `cp index.html` (no transform) |
| **demo** | Neutral default | localStorage sample data, **view-only**, trial lock + online kill-switch, no sync | Advertising / evaluation | `build/make-demo.js` |
| **full / paid** | Neutral (or buyer's custom via `icon_url`) | Buyer connects their own Firebase (or baked-in), optional licence-key gate, terser-obfuscated | Paying customers | `build/make-full.js` |

**Important:** never hand-edit the big file for a build — edit `index.html` once
and let the build scripts produce the variants. The **own** build is literally
the unmodified `index.html`, so all real development happens in `index.html`.

### Build scripts (`build/`)
- `make-demo.js` — strips army/org wording, view-only DEMO mode, trial lock,
  online kill-switch; takes `--dataset multi|single --days N --kill-url --contact --app-version --out`.
- `make-full.js` — paid build, terser-obfuscated, connect-your-cloud, optional
  licence-key gate; `--firebase --owner --contact --license-secret --kill-url --app-version --out`.
- `neutralize.js` — shared wording-stripping used by the above.
- `stage.js` — resizes the chosen icon (jimp) and writes a neutral PWA manifest.
- `apk-icon.js` — full-bleed navy 1024 icon for `@capacitor/assets`.
- `android-sign.js` — patches Capacitor `app/build.gradle` to add a release
  signing config (keystore + env passwords).
- `tauri-updater.js` — patches the Tauri project to enable the auto-updater.
- `licence-manager.html` — tool for generating licence keys.
- `assets/icon-neutral.png`, `assets/icon-crest.png` — the two app icons (1024²).

> **Note:** `make-demo.js`/`make-full.js` resolve `--out` **relative to the repo
> root** (`path.join(ROOT, out)`), so an absolute `--out` is joined onto the repo.
> When testing locally, use a repo-relative path like `dist/_ubtest/index.html`
> (the `dist/_ub*` pattern is gitignored).

### Licence keys
Format `SP-<ID>-<EXPC>-<SIG>`; signature = HMAC-SHA256, first 8 hex chars
uppercased. Verified **offline** in the browser via Web Crypto.

---

## 3. Packaging (desktop + mobile)

- **Windows = Tauri** (`packaging/tauri`) — lean native, uses the built-in
  WebView2. ~2 MB installer / ~8 MB portable (vs ~80 MB for Electron). Produces
  `Strength-Portal-Setup.exe` (installer — supports auto-update) and
  `Strength-Portal-portable.exe` (runs with no install).
- **Android = Capacitor** (`packaging/capacitor`) — produces `Strength-Portal.apk`.
  minSdk 23 (Android 6.0+). **Install the APK via the phone's browser**, then
  allow "install from unknown sources" — **WhatsApp corrupts APKs** (that was the
  "no associated app" error the owner hit).
- **Electron** (`packaging/electron`) — kept only as a fallback.
- **iOS** (`docs/IOS.md` + `.github/workflows/ios.yml`) — compile-check scaffold
  only. iOS **cannot be sideloaded**; it needs a paid **Apple Developer account
  ($99/yr)** + TestFlight/App Store. Not built for distribution yet.

---

## 4. Build & release automation (GitHub Actions)

- **`.github/workflows/build.yml`** — the main build. `workflow_dispatch` with a
  `variant` input (`own` / `demo` / `full`) plus options (icon_url, dataset,
  days, kill_url, contact, owner, firebase_config, license_secret). Matrix:
  `windows-latest` → Tauri EXE, `ubuntu-latest` → Capacitor APK. A `release` job
  publishes the EXE + APK to GitHub Releases, tag `<variant>-build-<run_number>`.
  - Dispatch by workflow id **458883301** (or filename `build.yml`):
    `gh api -X POST repos/engrhilmi/apei-strength/actions/workflows/458883301/dispatches -f ref=main -f "inputs[variant]=own"`.
  - APK job raises minSdk to 23, pins `androidx.work` to 2.9.1 (see Fixes),
    generates launcher icons, signs if `ANDROID_KEYSTORE_BASE64` secret is set
    (else debug APK), retries gradle up to 4× on transient Maven 429s.
  - For the **own** build, the `guides/*.pdf` are bundled into the app so the
    in-app User Guide works offline.
- **`.github/workflows/ios.yml`** — macOS compile-check for the iOS scaffold.
- **`.github/workflows/ota.yml`** — manual Capgo OTA publish (gated on
  `CAPGO_TOKEN` secret).

### CI/build gotchas already solved
- firebase-tools pinned to **13.29.1** (16.x needs Java 25+; runner has Java 21).
- Firestore emulator rejects a rules path outside the project dir → the rule
  tests copy `../../firestore.rules` locally via a `pretest` script.

---

## 5. Updating already-installed apps (all 4 mechanisms implemented)

Documented in `docs/UPDATES.md`:
1. **In-app "update available" banner** — build bakes `--app-version=<run_number>`;
   the app fetches a hosted `licenses.json` and compares `latest` vs the build
   number, showing a dismissible bar. Only active when a kill-url is set.
2. **Android release keystore** — so updates install in place (owner must create
   a keystore and set `ANDROID_KEYSTORE_BASE64` / `ANDROID_KEYSTORE_PASSWORD` /
   `ANDROID_KEY_ALIAS` / `ANDROID_KEY_PASSWORD` secrets). Without it, CI builds a
   debug APK (fine for testing, not updatable in place).
3. **Tauri auto-updater** — for Windows installer (`build/tauri-updater.js`;
   needs `TAURI_UPDATER_PUBKEY` secret + `TAURI_UPDATER_ENDPOINT` var +
   `TAURI_SIGNING_PRIVATE_KEY`/`_PASSWORD`).
4. **Capgo OTA** — push web-bundle updates to Android without a store
   (`ota.yml`, `@capgo/capacitor-updater`, inert by default: `autoUpdate:false`).

---

## 6. Security / data model

`firestore.rules` enforces **per-school isolation** (verified 21/21 against the
Firestore emulator; tests in `test/rules/`):
- Helpers: `myschool()`, `ownSchool()` (principal/clerk/staff), `broadWriter()`
  (superadmin/hq), `seesAllStudents()`.
- `strength/{doc}`, `students/{doc}`, `stuIdx/{doc}` are restricted so a
  clerk/principal/staff can only read/write **their own school's** data;
  superadmin/hq have full access; shared totals remain readable; anonymous
  denied.
- Other collections (daily, transactions, transfers, …) left at `isStaff()`
  write / `signedIn()` read to preserve cross-school/aggregate flows.

Data shapes: students docs carry `.school`; `strength` and `stuIdx` docs are
keyed by school code. Students load via `where("school","==",code)`.

### Distribution to the owner's own schools
The **own** build is shared with the owner's schools; each school is
differentiated by its **per-user account** (role + school), with the per-school
isolation above enforcing separation. See `docs/ONBOARD-SCHOOL.md`.

---

## 7. Versioning

- Internal constant **`PV`** in `index.html` drives the "What's new" feature and
  job cards. Currently **`"6.0.0"`**.
- Shown to users at the bottom of the ☰ menu ("📘 Strength Portal · Version 6.0.0").
- Build number (CI `run_number`, e.g. 33/34/35) is separate and appears in the
  release tag / filenames; the update banner compares build numbers.
- **Do not lower `PV`** — the "What's new since last visit" logic compares
  `vNum(item.version) > vNum(seen)`; lowering it breaks that. Bump up only.

---

## 8. Documentation files (`docs/`)

| File | What it is |
|---|---|
| `HANDOFF.md` | **This file** — the complete backup / continuation brief. |
| `MANUAL.md` | Operator/user manual. |
| `DISTRIBUTION.md` | The three variants and how to build & hand them out. |
| `UPDATES.md` | How to issue updates to installed apps (the 4 mechanisms). |
| `ONBOARD-SCHOOL.md` | Adding a school + its users with per-school isolation. |
| `FIREBASE-SETUP.md` | Standing up a buyer's own Firebase. |
| `SYNC.md` | How live Firestore sync works. |
| `IOS.md` | iOS path + Apple Developer/TestFlight constraints. |
| `NEW-APP-PROMPT.md` | Reusable master prompt for building future sellable apps the same way. |

---

## 9. Git / workflow conventions

- Repo: `engrhilmi/apei-strength`. Default branch: **main**.
- Development branch: **`claude/keen-carson-hj3y9j`**. Commit there, open a PR,
  squash-merge to main, then reset the branch to main.
- GitHub ops use **`gh api` (REST) only** (porcelain `gh pr`/`gh issue` and
  GraphQL are refused in this environment). Merge:
  `gh api -X PUT repos/engrhilmi/apei-strength/pulls/<n>/merge -f merge_method=squash`.
- This environment **cannot** delete GitHub releases (403) or deploy to the
  owner's Firebase — those are owner-side actions.

---

## 10. Chronological story (what was done, in order)

1. **App icon / monogram** — neutral default icon for demo/paid; APEIs crest for
   the owner's **own** build only. (Owner: "just have that [crest] for my
   personal use version. For others, let the provision of their customized icon.")
2. **Dashboard "Your portals" overlap bug** — HR/CV-bank card icon overlapped the
   title; fixed across all variants.
3. **Sync explanation** — documented in `docs/SYNC.md`.
4. **"Do all three"** — iOS scaffold (`docs/IOS.md`, `ios.yml`), master prompt
   (`docs/NEW-APP-PROMPT.md`), and ad copy (delivered in chat).
5. **HTML-first rationale & Tauri** — explained why HTML-first, and Tauri as the
   lean-EXE upgrade path. Diagnosed the APK "no associated app" issue as WhatsApp
   mangling the APK → download via phone browser.
6. **Harden rules + onboarding + convert to Tauri** — per-school isolation in
   `firestore.rules` (21/21 emulator tests), `docs/ONBOARD-SCHOOL.md`, Windows
   converted to Tauri for all variants.
7. **Updates question → "Do all you suggest"** — implemented all 4 update
   mechanisms (section 5), `docs/UPDATES.md`.
8. **APK build fixes (three rounds):**
   - minSdk 22→23 (Capgo/androidx.work needs 23). PR #13.
   - Gradle retry loop for transient Maven 429s. PR #14.
   - Pin `androidx.work` → 2.9.1 (2.10.x needs compileSdk 35; Capacitor 6 uses
     34). PR #15; a YAML-heredoc indentation break was fixed in PR #16.
9. **Builds went green** — own-build-33 / demo-build-34 / full-build-35 (after the
   feature work below).
10. **Feature round (PR #17):**
    - **Version in the ☰ menu**, `PV` bumped to **6.0.0**, with matching
      "What's new" entries.
    - **User Guide bug fixed** — in packaged apps a missing `guides/*.pdf` was
      answered with `index.html`, so the guide window showed a **duplicate
      dashboard**. The loader now verifies the fetched file is really a PDF
      (content-type + `%PDF` magic bytes) before embedding, and shows a graceful
      message otherwise. Guides are bundled into the **own** build for offline use.
    - **Print on the first page** — Excel / Word / Print-PDF bar added to the
      Dashboard (reuses `expBar("dash")` / `EXPORTS.dash`).
    - **Dashboard "As on <date>" date picker** — pick any past day; strength,
      authorised, boys/girls, surplus/deficit and waiting show as they stood that
      day, with a "Back to today" reset and a frozen-figures banner. Reuses the
      existing as-of snapshot engine (`asOfState` / `withAsOf`); a new `dashRun()`
      wraps the figure regions and the dashboard print export. Operational
      "today" panels (entry status, data-bank progress) stay live.
    - Verified in a local demo build with Playwright: boots with no JS errors;
      version shows; picker/print/banner/reset work; guide shows the graceful
      message with **no** embedded app iframe.
11. **README download table** updated to builds 33/34/35 (PR #18).
12. **Handoff/backup** — created `docs/HANDOFF.md` + `CLAUDE.md` (PR #19); owner
    wants this backup updated and resent after every response.
13. **Windows SmartScreen** — owner saw "Windows protected your PC" on the EXE.
    Explained it is the normal warning for an **unsigned** app (not a problem):
    run via *More info → Run anyway*. Documented the code-signing options (Azure
    Trusted Signing, OV, EV cert) in `docs/DISTRIBUTION.md`. **Windows code-signing
    is NOT yet wired in CI** — it needs the owner's certificate; wire it (gated on
    a cert secret, like the Android keystore) when they obtain one.

### Key technical anchors in `index.html` (for quick navigation)
- `const PV = "6.0.0"` — version.
- Hamburger menu HTML (~line 1075–1097) — version footer lives here.
- `VIEWS.dash` (~line 1203) — dashboard shell + regions; the date picker, print
  bar and banner are in `shell`; `dashRun()` + region wrapping just after.
- `EXTRA_CHG.dashDay` / `EXTRA_ACT.dashToday` (near `projTog`) — the picker handlers.
- `EXPORTS` registry (~line 2034) — `dash` entry (print models), wrapped in `dashRun`.
- `asOfState()` / `withAsOf()` (~line 686) — the historical-snapshot engine.
- `EXTRA_ACT.guide` (~line 4461) — User Guide loader (PDF-verify guard).
- `PX_NEW` (~line 7483) — "What's new" items; `vNum` (~7534).

---

## 11. Current state & what's pending

**Current builds (all green, exe + apk + release):**
- `own-build-33`  → https://github.com/engrhilmi/apei-strength/releases/tag/own-build-33
- `demo-build-34` → https://github.com/engrhilmi/apei-strength/releases/tag/demo-build-34
- `full-build-35` → https://github.com/engrhilmi/apei-strength/releases/tag/full-build-35

**Owner-side tasks (documented, not blocking):**
- Generate an Android keystore + set the four `ANDROID_*` secrets (for in-place
  Android updates).
- Optionally set up Tauri updater keys + a Capgo account; host a `licenses.json`
  with `latest`/`url` for the update banner.
- Delete superseded old releases — run (on your own machine, GitHub CLI signed in):
  `for t in own-build-30 demo-build-31 full-build-32; do gh release delete "$t" --repo engrhilmi/apei-strength --cleanup-tag --yes; done`
- iOS distribution needs a paid Apple Developer account if/when desired.

**No known open bugs.**

---

## 12. Environment constraints (for whoever continues)

- Chromium + Playwright are preinstalled for local UI testing of a built **demo**
  (the own/full builds need real Firebase/auth and won't fully run standalone).
- Tools available: ImageMagick, jimp@0.22, Node 20/22, Java 21,
  firebase-tools 13.29.1, @firebase/rules-unit-testing@3 + firebase@10.
- Outbound network is allow-listed; GitHub + common package registries are
  reachable.

---

## Maintaining this file

**After each working session, update:** the "Last updated" line at the top, the
chronological story (section 10), current builds (section 11), and anything that
changed. Keep it complete enough that a fresh LLM can continue from this file
alone. The owner also receives a copy of this file after each response.

> Tip for the owner: the raw, word-for-word chat transcript can additionally be
> exported from the Claude app itself. This HANDOFF.md is the practical
> continuation brief (more useful to another LLM than a raw transcript).
