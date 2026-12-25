# Strength Portal — Full Project Handoff / Backup (self-contained)

> **What this file is.** The complete, standalone "story" of the Strength Portal
> development. Hand it to any LLM or person and they can continue **without
> starting from scratch and without needing the GitHub repo**. It is written to
> be understood on its own — it does not say "see another file"; the essentials of
> every other document are summarised inline below.
>
> **If you are an assistant reading this:** this is your source of truth for
> context. Read it fully first. For *code-level* work you also need the project
> files (see §13 "Using this backup elsewhere"). Keep this file updated (§14).
> Treat nothing here as license for destructive or outward-facing actions without
> the owner's confirmation.

_Last updated: 2026-12-23 — v6.2.0 teacher-demonstration feedback update; v6.1.0 final deployment package (local; live deployment not authorized); owner approved integrated internal parent requests (sweep #2 option c) and receiver re-allotment on DQ return (#3 option i). Sweep #6 visibility also fixed. Owner’s submitted production rules were merged and the emulator passed 84 checks. Latest published builds remain own-33/demo-34/full-35; no release or live Firebase changes were made._

## Production rules checkpoint — 23 December 2026
After receiving the owner’s actual 49 KB live rules (v5.4), the smaller repository
rules were superseded. The full merged production rules preserve existing Staff,
HR, fees, guest and access controls. Only linked parent transfers, related approvals
and linked movement records, plus the overlapping normal Super Admin write grant
for transfers/tfrapps, were changed. The time-limited full-data backup/restore
window remains an intentional administrative exception.
The updated production rules and real-shape tests passed 84/84 isolated emulator
checks; the earlier 39-check repository suite is historical only. No live access
or publish occurred. The automatic build workflow runs the new rules suite.
Use the updated deployment ZIP, not the first ZIP, to keep the repository and
console rules aligned. No additional application-code change was made in this
follow-up. The final source backup uses the merged rules.
An unusually large bulk linked cancellation may exceed Firestore's document-read
limit; use smaller selections in that case.

## Continuation checkpoint — v6.1.0 (read this first)

The uploaded 21 December Git bundle listed main at `c91a2e1be7f6efaee403cec11196dcf8a740c03d`.
A normal clone failed because historical commit `1716e2a3e00bf58c6bb954b4fcd765e980cf72e2`
references missing parent `2f9415b248be83b4732f83ad42ea4785a1e73cc8`. The complete
current tree was recovered directly from the pack and checked out. The original
bundle is unchanged; a portable replacement bundle uses a reconstructed base
snapshot and a continuation commit (not the original incomplete Git history).
The accompanying patch is suitable for applying to the original intact repo at
`c91a2e1`. Do not treat the reconstructed Git history as the historical GitHub
history or force-push it.

**Owner decision, 23 Dec:** parent requests from a current school already in
this portal must be linked to a real sending-school student and to the existing
operational transfer. Source and receiver strength remain unchanged until DQ
approval. Requests from an explicitly external school (`__other`) still admit
normally. If DQ returns a transfer, the receiving school re-allots and submits
again. Ordinary operational transfers retain the previous SA direct-admit
exception; linked parent requests always use Approvals (SA may exercise its
existing approval role there).

### Operator sequence
1. DQ / an authorized user marks the parent request Approved. The source school
   clerk (or SA) now sees **Verify & send transfer**. Receiver sees a message
   waiting for source verification, not a direct Admit button.
2. Source clicks Verify. The portal loads that school's register from the server,
   matches present Adm No, name, father (if supplied), and status On roll. The
   source clerk confirms the child and destination shown. Missing/ambiguous match,
   existing transfer, invalid class or zero source strength blocks the operation.
3. The application keeps its Approved status, gains `linkedTfrId`, and the source
   student's `pendTfr` is set; the operational transfer is `sent`, with
   `tfrAppId` pointing to the parent application. No −1/+1 yet.
4. Receiver chooses Accept & allot, enters section and receiving Adm No, then
   sends to DQ. Conflicting/on-roll destination numbers are rejected. Transfer
   gains `approvalId` and status `school_accepted`; still no change in strength.
5. DQ approves. In one guarded Firestore transaction the source is marked
   Transferred out, destination becomes On roll (matching inactive record reused
   only where identity agrees), the two movement entries are created (−1/+1),
   transfer becomes approved and the application becomes Transferred. The
   admission number is checked against the destination index in the transaction.
6. DQ Return changes the transfer back to sent and clears `approvalId`; source
   flag and application link remain. Receiver sees DQ's correction remark and
   submits a fresh approval. A stale approval cannot complete the transfer.
7. Receiver/DQ rejection leaves the source child on roll. Source uses Restore
   student to cancel and clear the pending flag/link; request returns to the
   Approved queue for retry or Regret. Cancellation before allotment likewise
   leaves both school figures unchanged. A linked movement cannot be reversed
   one half at a time. Owner explicitly rejected reversal: a completed transfer is final; any later movement requires a new transfer from the current school.
8. Approved external requests still use one-click/bulk admission. Unknown
   source school must be corrected first. Linked/completed requests cannot be
   changed or removed via the main request controls. Bulk Admit only appears
   when an eligible Approved external request is shown (max 50 per guarded save).

### Implementation and verification
- `index.html`: helper predicates `tfrInternal`, `tfrExternal`, `tfrMutable`,
  `tfrCanStart`, `tfrCanAdmit`; `startParentTransferOps`, `tfrLinkGuard`,
  `tfrRequestGuard`, `clearParentLink`; `ACT.tfrStart` / `FORMS.tfrStart`; changed
  `buildTxOps`, `tfrAcceptOps`, `apprApply` / `apprDecide`, acceptance/reject/cancel
  paths, request edit control and table. `guardOps` and `checkOpsGuard` let
  Fire.apply use `runTransaction` when guarded, with current-state checks and
  atomic writes; Local applies checks before writes. `PV` now 6.1.0.
- `firestore.rules`: proposed restrictions for linked source/receiver/DQ state
  transitions and direct internal-admission prevention, plus scoped transfer
  approval read/create/update support. Other legacy app collections remain
  outside the limited rule changes; audit them separately before production.
- `test/linked-transfer.test.cjs`: **13/13 passed** in Node on extracted real
  application functions with an isolated synthetic in-memory data store. Tests
  cover sheet and bank modes, duplicate/mismatched student, stale start, DQ
  return/re-allotment and stale decision, cancellation and DQ rejection, duplicate
  admission, concurrent destination number guard, old duplicate fix/capacity.
- `test/rules/rules.test.mjs`: **39/39 passed** against the local Firebase
  Firestore emulator on synthetic data. Tests include a guarded DQ transaction
  with two movement records, source/destination student records and indexes,
  and 500 + 400 changing to 499 + 401 only on approval; rejected replay and
  completed-transfer reopening. No production project accessed.
- `test/linked-transfer-browser.cjs`: browser-based source/receiver/DQ workflow
  test on a writable-in-memory, synthetic demo-only copy with external network
  requests blocked; source verification, allotment, DQ return, receiver
  re-allotment, DQ completion and mobile viewport. The distributed demo remains
  read-only. DQ's Open transfer approval button points to Student records.
- Own, neutral demo (30-day trial) and neutral paid (buyer connects own Firebase)
  web builds generated. `.github/workflows/final-package.yml` automatically
  calls the existing Windows/Tauri and Android/Capacitor build workflows for
  all three editions on a main push; downloads appear as six artifact groups.
  It neither publishes a release nor deploys Firebase. Manual Build EXE + APK
  remains available for optional custom licensing and release publication.
- Native binaries have not been compiled here: owner declined remote GitHub use
  and chose final deployable source plus automatic workflow. A real cloud
  staging project was not provided: emulator and browser tests are local.
  The owner subsequently supplied the current production rules; the new merged rules and a
  targeted diff are supplied in the superseding package. The current production
  console rules must still match the supplied baseline before publishing.
  No production deployment or records changed.


---

## 1. What the product is

**Strength Portal** (originally "APEIs Strength Portal") is a school **strength
(enrolment) management** web app. It tracks student counts ("strength") across the
schools of **Army Public Educational Institutions (APEIs), Peshawar Region**,
Pakistan, and is being turned into a **sellable / shareable product**.

- **One file:** the entire app is a single `index.html` (~9,100 lines, ~1.6 MB,
  mostly inline JavaScript + CSS). No build step is needed to run it — open it in a
  browser. This is deliberate: it keeps the product simple to host, copy and sell.
- **Backend:** Firebase — **Firestore** (database) + **Firebase Auth** (logins).
  Any copy of the app pointed at the same Firebase project shares the **same live
  data** (changes appear in seconds across web + desktop + mobile).
- **Owner:** GitHub user `engrhilmi`. Repo: `engrhilmi/apei-strength` (owner-only;
  another LLM does **not** need it if it has this file + the project files in §13).

### Roles inside the app
`superadmin` (everything, every school, can back-date) · `hq` / DQ Office (all
schools: approvals, edits, trash/restore; no Setup) · `viewer` (read-only) ·
`principal` (own school) · `clerk` (own school, data entry) · `teacher` (own
class) · `staff` (one school, limited). `me().school` is a school code or `"ALL"`;
`mySchool()` returns null when `"ALL"`.

---

## 2. The three product variants

The same `index.html` is turned into three distributables by Node scripts in
`build/`. **All real development happens in `index.html`** — never hand-edit a
per-variant copy.

| Variant | Icon | Data / mode | For whom |
|---|---|---|---|
| **own** | APEIs crest | Real Firebase, full branding, **unmodified** `index.html` | The owner's own schools |
| **demo** | Neutral | localStorage sample data, **view-only**, trial lock + online kill-switch, no sync | Advertising / evaluation |
| **full / paid** | Neutral (or buyer's custom icon) | Buyer connects their own Firebase (or baked-in), optional licence-key gate, obfuscated | Paying customers |

### Exact build commands (run from repo root; Node installed)
```bash
# demo (view-only sample app)
node build/make-demo.js --dataset=multi --days=30 --kill-url="" --contact="the owner" \
     --app-version=<n> --out=dist/demo/index.html

# full / paid (buyer connects own Firebase)
node build/make-full.js --owner="Owner Name" --contact="the owner" --license-secret="" \
     --kill-url="" --app-version=<n> --out=dist/full/index.html

# full / paid (bake a buyer's Firebase in)
node build/make-full.js --firebase=buyer-fb.json --owner="..." --license-secret="SECRET" \
     --app-version=<n> --out=dist/full/index.html

# own = just copy the unmodified file
cp index.html dist/own/index.html
```
> **Gotcha:** `make-demo.js`/`make-full.js` resolve `--out` **relative to the repo
> root** (`path.join(ROOT, out)`). Use a repo-relative path like
> `dist/_ubtest/index.html` for local testing (`dist/_ub*` is gitignored).

### Scripts in `build/`
- `make-demo.js` / `make-full.js` — produce the demo / paid variants (above).
- `neutralize.js` — shared helper that strips army/APEIs wording for demo & full.
- `stage.js` — resizes the chosen icon (jimp) + writes a neutral PWA manifest into
  the packaging web folder.
- `apk-icon.js` — full-bleed navy 1024² icon for `@capacitor/assets`.
- `android-sign.js` — patches Capacitor `app/build.gradle` to add a release
  signing config (keystore + passwords from env).
- `tauri-updater.js` — patches the Tauri project to enable the auto-updater.
- `licence-manager.html` — tool to generate licence keys.
- `assets/icon-neutral.png`, `assets/icon-crest.png` — the two app icons.

### Licence keys
Format `SP-<ID>-<EXPC>-<SIG>`; signature = HMAC-SHA256, first 8 hex chars,
uppercased. Verified **offline** in the browser with Web Crypto. Demo/full can
require a key to activate (`--license-secret`); blank = no key required.

---

## 3. Packaging (desktop + mobile)

- **Windows = Tauri** (`packaging/tauri`) — lean native, uses the OS's built-in
  **WebView2**. ~2 MB installer / ~8 MB portable (the old Electron build was
  ~70–80 MB). Outputs `Strength-Portal-Setup.exe` (installer; supports
  auto-update) and `Strength-Portal-portable.exe` (runs with no install).
- **Android = Capacitor** (`packaging/capacitor`) — outputs `Strength-Portal.apk`.
  minSdk 23 (Android 6.0+). **Install the APK via the phone's browser**, then allow
  "install from unknown sources". **WhatsApp corrupts APKs** — that caused the "no
  associated app" error the owner hit; never distribute the APK through WhatsApp.
- **Electron** (`packaging/electron`) — kept only as a fallback; superseded by
  Tauri for being ~10× larger.
- **iOS** — compile-check scaffold only. iOS **cannot be sideloaded**; distributing
  it needs a **paid Apple Developer account ($99/yr)** + TestFlight/App Store.

---

## 4. "Windows protected your PC" (SmartScreen) — important for selling

When the `.exe` runs, Windows may show a blue **"Windows protected your PC /
Microsoft Defender SmartScreen prevented an unrecognized app from starting"** box.

- **This is normal and NOT a defect, virus, or build problem.** It appears for any
  Windows program that is **not code-signed** with a paid certificate and has not
  yet earned download **reputation**.
- **It is unrelated to file size or to Tauri vs Electron.** The old 70–80 MB
  Electron build was also unsigned and shows the same warning; it likely stopped
  warning only because that exact file had been "Run anyway"-ed / downloaded enough
  on that PC. **Every new build is a new file with zero reputation**, so the warning
  returns. Reverting to Electron would NOT remove it.
- **Run it now:** click **More info → Run anyway** (once per build per machine).
- **Remove it for buyers (needs money, no free trick):**
  1. Azure Trusted Signing — ~US$10/month (needs a registered business identity). Cheapest.
  2. OV code-signing certificate — ~US$150–300/yr; warning fades as reputation builds.
  3. **EV code-signing certificate — ~US$300–500/yr; removes the warning immediately.** Best for a paid product.
- Once a certificate exists, CI can sign the Tauri build automatically (same gated
  pattern as the Android keystore). **Not wired yet** — it needs the owner's cert.

---

## 5. Build & release automation (GitHub Actions)

- **`.github/workflows/build.yml`** — main build. Manual `workflow_dispatch` with a
  `variant` input (`own`/`demo`/`full`) + options (icon_url, dataset, days,
  kill_url, contact, owner, firebase_config, license_secret). Matrix:
  `windows-latest` → Tauri EXE, `ubuntu-latest` → Capacitor APK. A `release` job
  publishes EXE + APK to GitHub Releases, tag `<variant>-build-<run_number>`.
  - Dispatch: `gh api -X POST repos/engrhilmi/apei-strength/actions/workflows/458883301/dispatches -f ref=main -f "inputs[variant]=own"` (workflow id **458883301**, or filename `build.yml`).
  - APK job: raises minSdk to 23, **pins `androidx.work` to 2.9.1** (newer needs
    compileSdk 35; Capacitor 6 uses 34), generates launcher icons, signs if
    `ANDROID_KEYSTORE_BASE64` secret is set (else debug APK), retries gradle up to
    4× on transient Maven 429s. For **own**, bundles `guides/*.pdf` so the in-app
    User Guide works offline.
- **`.github/workflows/ios.yml`** — macOS compile-check for the iOS scaffold.
- **`.github/workflows/ota.yml`** — manual Capgo OTA publish (gated on `CAPGO_TOKEN`).
- **CI gotchas solved:** firebase-tools pinned to **13.29.1** (16.x needs Java 25+;
  runner has Java 21). Firestore emulator rejects a rules path outside the project
  dir → rule tests copy `../../firestore.rules` locally via a `pretest` script.

---

## 6. Updating already-installed apps (all 4 mechanisms implemented)

1. **In-app "update available" banner** — build bakes `--app-version=<run_number>`;
   the app fetches a hosted `licenses.json` and compares its `latest` field vs the
   build number, showing a dismissible bar. Active only when a kill-url is set.
2. **Android release keystore** — so updates install in place. Owner creates a
   keystore and sets secrets `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`,
   `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`. Without them CI builds a debug APK
   (fine for testing, not updatable in place).
3. **Tauri auto-updater** (Windows installer) — needs `TAURI_UPDATER_PUBKEY`
   secret + `TAURI_UPDATER_ENDPOINT` var + `TAURI_SIGNING_PRIVATE_KEY`/`_PASSWORD`.
4. **Capgo OTA** (Android, no store) — `@capgo/capacitor-updater`, inert by default
   (`autoUpdate:false`); publish via `ota.yml` with `CAPGO_TOKEN`.

> Best fit for OTA/auto-update: the "buyer connects their own Firebase" model where
> the code is identical for everyone. If a different Firebase is baked per buyer,
> keep those copies on manual/keystore updates.

---

## 7. Security / data model

`firestore.rules` enforces **per-school isolation** (verified 21/21 against the
Firestore emulator; tests in `test/rules/`):
- Helpers: `myschool()` (the user's school code, or null for ALL), `ownSchool()`
  (principal/clerk/staff), `broadWriter()` (superadmin/hq), `seesAllStudents()`.
- `strength/{doc}`, `students/{doc}`, `stuIdx/{doc}`: a clerk/principal/staff can
  read/write **only their own school's** data; superadmin/hq have full access;
  shared totals stay readable; anonymous denied.
- Other collections (daily, transactions, transfers, …) kept at `isStaff()` write /
  `signedIn()` read to preserve cross-school/aggregate flows.
- Data shapes: `students` docs carry `.school`; `strength`/`stuIdx` docs are keyed
  by school code. Students load via `where("school","==",code)`.

### How sync works (summary of what buyers/owner need to know)
Every app copy (web page, Windows exe, Android apk) that uses the **same Firebase
config** reads/writes the **same Firestore database**, so edits appear live
everywhere within seconds. The **own** build carries the owner's real Firebase
config; a **full/paid** buyer uses their own Firebase project, so their data is
entirely separate from everyone else's.

### Onboarding a school (summary)
Super Admin creates a login for each person with a **role** and a **school code**;
the per-school rules then limit that person to their school's data. The owner
shares the **own** build with all their schools — one app, many accounts.

### Setting up a buyer's Firebase (summary)
Create a Firebase project → enable Firestore + Email/Password Auth → copy the web
config → either paste it into the full build (`--firebase`) or let the buyer paste
it in-app (connect-your-cloud). Deploy `firestore.rules` to that project.

---

## 8. Versioning

- Constant **`PV`** in `index.html` drives the "What's new" feature + job cards.
  Currently **`"6.1.0"`** in the local candidate (published builds were v6.0.0). Shown to users at the bottom of the ☰ menu
  ("📘 Strength Portal · Version 6.0.0").
- Build number (CI `run_number`, e.g. 33/34/35) is separate; it appears in release
  tags/filenames and is what the update banner compares.
- **Never lower `PV`** — "What's new since last visit" compares
  `vNum(item.version) > vNum(seen)`; lowering it breaks that logic. Bump up only.

---

## 9. Other documents in the repo (contents summarised above)

`MANUAL.md` (operator manual) · `DISTRIBUTION.md` (variants + build + the
SmartScreen/signing section) · `UPDATES.md` (the 4 update mechanisms, with the
keytool/keygen commands) · `ONBOARD-SCHOOL.md` · `FIREBASE-SETUP.md` · `SYNC.md` ·
`IOS.md` · `NEW-APP-PROMPT.md` (a reusable master prompt for building future
sellable apps the same way) · **`SELLING.md`** (business playbook: 3 delivery
models — one-time sale / you-host-per-buyer rent / SaaS — with suggested rates,
cancellation methods, the free SmartScreen fix, economical hosting/VPS options,
Google Play, licence-key recap, and sales-tracking) · **`BUYER-QUICKSTART.md`**
(one-page, non-technical onboarding for a new buyer: first-run "connect your cloud"
explained, logins, roles, where the apps are) · **`marketing/`** (the self-
explaining poster `poster.html` + rendered `Strength-Portal-Poster.png`, and the
`Strength-Portal-Sales-Tracker.xlsx` customer/income workbook) · `HANDOFF.md` (this
file). You do **not** need to read them to understand the project — their essentials
are inlined here — but they exist in the repo/zip for depth.

---

## 9a. Transfer systems (two separate things — important before touching transfers)

There are **two independent "transfer" features**; do not confuse them:

1. **Transfer requests — `tfrapps` collection** (subtab "📋 Transfer requests —
   seniority list"). Parents/applicants asking to move a child **into** an APEI.
   This is a **waiting/seniority list**; its Status dropdown (Pending / Approved /
   Transferred / Regret / Withdrawn) is **just a label** on the request — changing
   it does **not** currently move a student or notify a receiving school.
   - **Seniority** is ranked **per group** `k = choice1 + "|" + class` (per
     first-choice school + class), so two rows legitimately show the **same**
     seniority number when they belong to **different** school/class groups — this
     is **by design**, not a bug (answers screenshot ss1).
   - Right-side actions are **Edit** / **Remove** only; there is **no bulk select**
     yet (ss4).

2. **Inter-APEI transfers — `transfers` collection** (subtab "🔁 Transfers between
   APEIs — in transit"). The operational **two-step move** between two schools that
   are both on the portal: sender records **APEI-OUT** (−1 there, status `pending`),
   receiver **accepts** here and picks the section (+1 there).
   - `tIn` (Incoming) / `tOut` (Outgoing) regions already show **all schools** for
     Super Admin / HQ (`const all = isSA() || role()==="hq"`). Only the **panel
     headings** used to say "your school"; now fixed to say "(all schools)" /
     "sent by all schools" for SA/HQ (answers ss5).
   - **A DQ/HQ approval gate already exists** but is partial: `acceptTfr`
     (~line 9019) only routes through an approval step **when `role()==="clerk" &&
     apprOn("tfr")`** — it sets status `accept_wait` and creates an approval item.
     **SA and HQ acceptances complete immediately (bypass).** `apprOn("tfr")` =
     `(ST().apprOff||[]).indexOf("tfr") < 0` → **ON by default** (toggle lives in the
     `apprOff` list in Setup/settings).

### Historical transfer-workflow design notes (superseded by the continuation checkpoint at top)
From the 6 screenshots + notes (ss2, ss4, ss6 + "third check"):
- **Mandatory DQ "third check" for inter-APEI transfers:** sender → **DQ Office
  approves** → receiving school's "waiting for approval" tab → receiving clerk
  accepts. Today the clerk-side gate exists but **HQ/SA bypass**; owner wants **DQ
  Office to NOT be able to directly admit** (only *nudge/ask* via message), while
  **Super Admin may still directly admit**.
- ~~**Wire the transfer-REQUEST (`tfrapps`) approval → the receiving school's
  acceptance queue** (currently the Status dropdown is only a label — ss2).~~
  **DONE (step 3):** an **Approved** `tfrapps` row now shows a **✅ Admit to
  &lt;1st-choice&gt;** button (visible to that school's clerk and to Super Admin).
  One click opens a small dialog (class/section/gender/category/Adm No/date) and
  admits the child as an **inter-APEI arrival (+1)** at the 1st-choice school via
  `buildTxOps` (bank-safe: creates the student record and the counter inc), then
  marks the request **Transferred** (`admittedTo`/`admittedTx`/`admittedAt` stored).
  The sending school records the child leaving on their own side.
- ~~**Bulk select + bulk actions** for Super Admin (and some for DQ Office) across the
  transfer tabs (ss4, ss6).~~ **DONE (step 4):** (a) **Parent-requests tab** now has a
  tick column + bulk bar: **✓ Approve ticked** (Pending→Approved), **✕ Regret ticked**,
  and **✅ Admit ticked** (bulk one-click admit of Approved rows, +1 each into the first
  section of their class). (b) **In-transit transfers tab** has tick columns: **✕ Reject
  ticked** (incoming, SA / receiving clerk) and **✕ Cancel ticked** (outgoing, SA /
  sending clerk) — both zero-strength-change. (c) The **Approvals page already** provides
  the DQ Office's bulk **Approve / Return / Reject** for the operational transfer
  approvals (type `tfr`), so that side needed no change. Operational "accept & allot"
  stays per-student by design (each needs its own class/section).
- These touch **live enrolment counts**, so they are staged as a careful, separately
  reviewed phase rather than bundled with the marketing/heading work.
- **No user cap exists** anywhere in the code — a Super Admin can create unlimited
  logins (confirmed; answers the "how many users" question).

---

## 10. Full chronological story (what was done, in order)

1. **App icon** — neutral default for demo/paid; **APEIs crest for the own build
   only**. (Owner: "just have that [crest] for my personal use version. For others,
   let the provision of their customized icon.")
2. **Dashboard "Your portals" overlap bug** — card icon overlapped the title; fixed.
3. **Sync explanation** — documented.
4. **"Do all three"** — iOS scaffold, the reusable master prompt, and ad copy.
5. **HTML-first rationale + Tauri** — explained; diagnosed the APK "no associated
   app" issue as WhatsApp corrupting the APK → download via phone browser.
6. **Harden rules + onboarding + convert to Tauri** — per-school isolation
   (21/21 emulator tests); onboarding guide; Windows → Tauri for all variants.
7. **Updates → "Do all you suggest"** — implemented all 4 update mechanisms (§6).
8. **APK build fixes (three rounds):** minSdk 22→23 (PR #13); gradle retry on Maven
   429 (PR #14); pin `androidx.work` 2.9.1 (PR #15) + a YAML heredoc fix (PR #16).
9. **Builds green** — own-33 / demo-34 / full-35.
10. **Feature round (PR #17):**
    - **Version in the ☰ menu**; `PV` → **6.0.0**; matching "What's new" entries.
    - **User Guide bug fixed** — in packaged apps a missing `guides/*.pdf` was
      answered with `index.html`, so the guide window showed a **duplicate
      dashboard**. The loader now verifies the fetched file is really a PDF
      (content-type + `%PDF` magic bytes) before embedding; otherwise shows a
      graceful message. Guides are bundled into the **own** build for offline use.
    - **Print on the first page** — Excel / Word / Print-PDF bar on the Dashboard.
    - **Dashboard "As on <date>" picker** — pick any past day; strength,
      authorised, boys/girls, surplus/deficit and waiting show as they stood that
      day, with a "Back to today" reset and a frozen-figures banner. Reuses the
      as-of snapshot engine (`asOfState`/`withAsOf`); a new `dashRun()` wraps the
      figure regions + the dashboard print export. Operational "today" panels
      (entry status, data-bank progress) stay live.
    - Verified in a local demo build with Playwright: boots with no JS errors;
      version shows; picker/print/banner/reset work; guide shows the graceful
      message with **no** embedded app iframe.
11. **README download table** → builds 33/34/35 (PR #18).
12. **Handoff/backup** — created `HANDOFF.md` + `CLAUDE.md` (PR #19); owner wants
    this backup updated and resent after every response.
13. **Windows SmartScreen** — owner saw the warning on the EXE. Explained it is the
    normal unsigned-app warning (run via *More info → Run anyway*), unrelated to
    size/Tauri; documented signing options (PR #20). **Windows code-signing is not
    yet wired in CI — it needs the owner's certificate.**
14. **Self-contained backup** — rewrote this file to stand alone without the repo,
    and provided a full project ZIP to the owner.
15. **Selling playbook + marketing + transfer-heading fix (2026-12-21):**
    - **`docs/SELLING.md`** — full business playbook (3 delivery models with
      suggested rates, cancellation, free SmartScreen fix = lead with the web
      version, economical hosting/VPS, Google Play, licence keys, no user cap,
      sales tracking).
    - **`docs/BUYER-QUICKSTART.md`** — one-page non-technical buyer onboarding
      (explains the first-run "connect your cloud" screen that non-technical buyers
      found confusing).
    - **`docs/marketing/`** — a self-explaining promotional **poster** (HTML source
      + rendered PNG, 1080×1350) and a **sales-tracker** workbook
      (`Strength-Portal-Sales-Tracker.xlsx`, 3 sheets: Customers with Status/Model/
      Billing dropdowns, Monthly income, How-to-use) to record every customer and
      their WhatsApp/email/call contacts.
    - **Transfers heading fix (`index.html`)** — the "in transit" panel headings were
      hard-coded "your school"; now say **"(all schools)" / "sent by all schools"**
      for Super Admin / HQ (the data was already all-schools; only the label was
      misleading — ss5). Verified in a demo build with Playwright: logged in as Super
      Admin, headings render correctly, **zero page errors**.
    - Diagnosed all 6 transfer screenshots (see §9a); the deeper transfer-workflow
      changes (DQ third-check enforcement, request→queue wiring, bulk actions) are
      staged as the next phase.
16. **Transfer-workflow overhaul — design approved, build started (2026-12-21):**
    - **Design doc:** `docs/superpowers/specs/2026-12-21-transfer-workflow-design.md`
      (owner-approved). Agreed model: an inter-APEI transfer changes **no official
      strength on either school until DQ Office approves** — both the −1 (sender) and
      +1 (receiver) are **suspended**; both schools see a small "pending — in transit"
      note meanwhile. Order: sending school records out → **receiving school accepts &
      allots class/section (suspended)** → **DQ approves → it enters strength**. DQ can
      only **Approve / Regret / Nudge** (no admit); **Super Admin** keeps direct-admit;
      DQ on **every** inter-APEI transfer. Parent "Transfer requests": marking
      **Approved** drops the child into the 1st-choice school's **intake queue** for
      one-click admit. Plus **bulk select/actions** and the **Void→Reversed** rename.
      Approach **A** (extend the existing state machine) chosen over a new Intake module.
      Built as **5 small, demo-tested PRs**.
    - **Step 1 shipped:** **"Void" → "Reversed"** across the UI (Super Admin button,
      status tag, Log filter "Reversed only", activity/scorecard headers, confirm
      dialogs with plainer utility wording — "no longer counts toward strength; stays in
      the log as a record"). **Display-only** — the stored Firestore value `"void"` and
      all internal identifiers (`voidTx`, `bulkVoid`, `voidToOps`, `voidReason`, …) are
      unchanged, so nothing breaks. Clerks already saw "Undo"; that's kept. Verified in a
      demo build (Playwright, Super Admin): Log shows "Reversed only", no "Void/Voided"
      text remains, **zero page errors**.
    - **Step 2 shipped — inter-APEI DQ gate with suspended strength (`index.html`):**
      An inter-APEI transfer now changes **no official strength at either school until
      the DQ Office approves**. New state machine: `sent` (no change; student flagged
      `pendTfr`, both schools see a small "⏳ out/in pending DQ" note under the strength
      KPI) → `school_accepted` (receiving clerk accepts & allots class/section; still no
      change) → `approved` (DQ approves → −1 at sender + Transferred-out, +1 at receiver).
      **DQ cannot admit** (Approve/Reject on the Approvals page only); **Super Admin**
      bypasses (admits directly). Regret/cancel leaves **zero** net change. Both strength
      modes handled (counter = deferred `inc`; data-bank = student stays On-roll until
      approval). A guard blocks a second out/withdrawal/class-change on a student who
      already has a transfer awaiting DQ. Legacy in-flight transfers (`outTx` stored as a
      string) keep their old behaviour.
      - **Code:** `buildTxOps` (~1397, suspends the out), `tfrAcceptOps` (~3448, applies
        both −1 and +1 at approval), `acceptTfr` modal+form (SA bypass / school→DQ / hq
        blocked), `tIn`/`tOut` regions + `tfrTable` (new labels, Accept &amp; allot),
        `apprDecide` tfr branch (clears `pendTfr` on reject), `kpiHtml` (pending note),
        transfer load filters (3 places) now include `sent`/`school_accepted`.
      - **Verified** with a writable localStorage build + injected test hook (Playwright):
        send 0/0, school-accept 0/0, **DQ approve −1/+1**, **DQ regret 0/0**, `pendTfr`
        set→cleared, dashboard pending note and transfers tab render, **zero page errors**.
        (The view-only demo cannot exercise writes, so a writable test build was used.)
    - **Next:** step 5 (glitch sweep) — now done as a review (see below).
   - **Transfer workflow — step 5 (glitch sweep).** Reviewed the whole transfer
     path and wrote the findings to **`docs/TRANSFER-GLITCH-SWEEP.md`** (review only,
     no code changed, as the owner asked — "list them before changing"). Headline
     items: 🔴 **#1** `tfrAcceptOps` can create a **duplicate student** at the
     receiving school in the data-bank builds (always inserts a new record; should
     reuse by Adm No like the normal entry path — the parent-request Admit path is
     already safe). 🟡 **#2** parent-request Admit from a **portal** current school
     adds +1 with no −1 at the source (fine for external APEIs, a process decision
     for portal-to-portal). 🟡 **#3** DQ "Return for correction" on a transfer bounces
     it back to "waiting for acceptance" (confirm intended). ⚪ #4 no over-capacity
     notice on accept/admit; #5 legacy string `outTx` (dead for new installs); #6
     "Admit ticked" visible to SA with nothing Approved; #7 Transferred requests
     leave the default list. **Recommended:** fix #1 and #4 (safe, self-contained);
     #2/#3 need the owner's choice.
   - **Transfer workflow — glitch-sweep fixes #1 and #4 (owner approved).**
     - **#1 (duplicate student on transfer-accept):** `tfrAcceptOps` now looks up
       `findStuByAdm(t.to, admNo)`; if a record with that Adm No already exists at the
       receiving school it **updates** that record to On-roll (class/section/`prevSchool`)
       instead of inserting a second one. New-child case unchanged. Fixes the data-bank
       over-count. (The parent-request Admit path was already safe via `buildTxOps`.)
     - **#4 (over-capacity notice):** new `overCap(code,cl,sec)` helper (~8724); a
       "⚠ Section now over capacity." note added to the Super Admin direct-accept toast,
       the parent-request single-Admit toast, and the bulk-Admit toast (which lists each
       over-capacity section).
      - **Verified** (writable test build + Playwright): a pre-existing record at the
        receiving school was **reused** (one record, On-roll) with strength +1 and **no
        duplicate**; `overCap()` returns true when cap < strength and false otherwise;
        **zero page errors**.
     - **At the prior 21 Dec checkpoint:** sweep items **#2** (parent-request Admit from a *portal* current
       school adds +1 with no −1 at source) and **#3** (DQ "Return for correction" on a
       transfer bounces it back to "waiting for acceptance") are process decisions —
       waiting on the owner's choice of option.
   - **Transfer workflow — step 4 (bulk select + actions).**
     - **Parent-requests tab (`tfrapps`):** tick column + bulk bar. **✓ Approve ticked**
       (Pending→Approved), **✕ Regret ticked** (→Regret), **✅ Admit ticked** (bulk
       admit of Approved rows: +1 each into the first section of their class at the
       1st-choice school, request→Transferred; skips locked schools / missing classes
       with a note). Each bulk action shows a confirm dialog listing the children.
     - **In-transit transfers tab:** tick columns on both panels. **✕ Reject ticked**
       (incoming — SA or the receiving clerk, only `sent`/`pending` rows) and **✕ Cancel
       ticked** (outgoing — SA or the sending clerk) — both leave strength unchanged
       (clear `pendTfr`, no void since the out was suspended).
     - **Approvals page** already had DQ bulk **Approve / Return / Reject** for `tfr`
       approvals, so no change there.
      - **Code:** `tfrTableHtml` (~1876, tick column + bulk bar), `tfrTable` (~1457, now
        takes an optional `bulk` descriptor for the in-transit panels), `tIn`/`tOut`
        regions (~1450, pass the bulk descriptors), ACT `tfrBulkStatus` / `tfrBulkAdmit` /
        `tfrBulkReject` / `tfrBulkCancel` / `tfrTickNone` / `tfrMoveTickNone` (~8924),
        ticked-count listeners for `#tList` / `#tIn` / `#tOut` (~3766). Reuses the app's
        existing `data-sel` / `data-selall` select-all infrastructure.
      - **Verified** (writable test build + Playwright): bulk Approve → both Approved;
        bulk Admit → **+2** strength and both Transferred; bulk Reject → both rejected,
        strength unchanged; bulk Cancel → persisted `cancelled` in the store and dropped
        from the active list (correct — `cancelled` is not in the active-load filter),
        strength unchanged; **zero page errors**.
   - **Transfer workflow — step 3 (parent-request "Approved" → one-click Admit).**
     Option **(B)** as the owner chose. The `tfrapps` "Transfer requests — seniority
     list" tab is now the intake queue: when a request's **Status** is set to
     **Approved**, its row shows a **✅ Admit to &lt;1st-choice&gt;** button for that
     school's clerk and for Super Admin. The button opens a dialog and admits the
     child as an **inter-APEI arrival (+1)** at the 1st-choice school, then marks the
     request **Transferred**. The sending school records the child's exit separately
     (the `tfrapps` request is an application, not the operational `transfers` move).
      - **Code:** row button + hint in `tfrTableHtml` (~1876), `ACT.tfrAdmit` dialog
        (~8756, after `admitDlg`), `CHG.tfrAdmitCl` (section refresh, ~8978),
        `FORMS.tfrAdmit` (~9047, after `FORMS.admit`): uses `buildTxOps` with action
        `APEI_IN` so it is correct in both strength modes (bank = creates the student
        record; counter = adds the inc). Guards: only SA or the 1st-choice school's
        clerk; only while status is `Approved`; respects school lock.
      - **Verified** (writable test build + Playwright): Admit button renders for SA
        on an Approved row and the hint shows; one-click admit gives **+1** at the
        1st-choice school and sets status **Transferred** (`admittedTo`/`admittedTx`);
        the button is **hidden** for a clerk of another school; **zero page errors**.

### Key code anchors in `index.html` (for whoever has the file)
- `const PV = "6.0.0"` — version.
- Hamburger menu HTML (~line 1075–1097) — the version footer is here.
- `VIEWS.dash` (~line 1203) — dashboard shell + regions; the date picker, print bar
  and banner are in `shell`; `dashRun()` + region wrapping just after it.
- `EXTRA_CHG.dashDay` / `EXTRA_ACT.dashToday` (near `projTog`) — picker handlers.
- `EXPORTS` registry (~line 2034) — `dash` entry (print models), wrapped in `dashRun`.
- `asOfState()` / `withAsOf()` (~line 686) — the historical-snapshot engine.
- `EXTRA_ACT.guide` (~line 4461) — User Guide loader (PDF-verify guard).
- `PX_NEW` (~line 7483) — "What's new" items; `vNum` (~line 7534).
- `admTabs()` (~line 1441) — the transfer subtab bar (entry/new/tests/tfr/moves).
- `VIEWS.transfers` (~line 1443) — inter-APEI transfers; `shell` has the fixed
  "(all schools)" headings; `regions.tIn`/`tOut` filter by `all = isSA()||role()==="hq"`.
- `acceptTfr` (~line 9019) — acceptance logic; the `role()==="clerk" && apprOn("tfr")`
  branch is the DQ gate (SA/HQ bypass today). `apprOn` (~line 3400).
- Seniority ranking for `tfrapps` (~line 1846) — grouped by `choice1 + "|" + class`.

---

## 11. Current state

**Current builds (all green: exe + apk + release):**
- `own-build-33`  → https://github.com/engrhilmi/apei-strength/releases/tag/own-build-33
- `demo-build-34` → https://github.com/engrhilmi/apei-strength/releases/tag/demo-build-34
- `full-build-35` → https://github.com/engrhilmi/apei-strength/releases/tag/full-build-35

Each release has `Strength-Portal-Setup.exe`, `Strength-Portal-portable.exe`,
`Strength-Portal.apk`. **Published binaries are older than this local candidate.**

---

## 12. Pending / owner-side tasks

- **v6.1.0 candidate release gates:** run workflow and emulator tests in CI, browser-test on staging Firebase, check security rules and publish only after acceptance. See the continuation checkpoint at the top.

- **Windows code-signing** — get a certificate (EV removes the SmartScreen warning
  instantly; Azure Trusted Signing is cheapest) and ask the assistant to wire CI
  signing. This is the one thing standing between you and a fully professional,
  warning-free Windows launch. _Owner chose to decide on this later (2026-12-20);
  builds stay unsigned for now and run via "More info → Run anyway"._
- **Android in-place updates** — generate a keystore + set the four `ANDROID_*`
  secrets.
- **Update banner / OTA (optional)** — host a `licenses.json` with `latest`/`url`;
  optionally set up Tauri updater keys and a Capgo account.
- **iOS (optional)** — needs a paid Apple Developer account.
- **Transfer workflow:** owner chose integrated parent-request transfer and confirmed DQ return-for-re-allotment; implemented locally in v6.1.0. Completed linked transfers are final; future movement must be a new transfer, as requested by the owner.
- **Delete superseded releases** — on your own computer (GitHub CLI signed in):
  `for t in own-build-30 demo-build-31 full-build-32; do gh release delete "$t" --repo engrhilmi/apei-strength --cleanup-tag --yes; done`

---

## 13. Using this backup elsewhere (another LLM, no GitHub repo)

This file explains the **project and its history** on its own. But to make
**code changes**, an assistant also needs the **actual project files**. The owner
is kept supplied with a **full project ZIP** (`Strength-Portal-project-backup.zip`)
that contains everything:

- `index.html` — the entire app (edit this for all development; the **own** build is
  this file unchanged).
- `build/` — the variant build scripts + icons.
- `packaging/` — Tauri (Windows), Capacitor (Android), Electron (fallback).
- `.github/workflows/` — build / iOS / OTA automation.
- `firestore.rules` + `test/rules/` — security rules + emulator tests.
- `docs/` — all documentation, including this HANDOFF.
- `README.md`.

**To continue on another LLM:** paste this `HANDOFF.md` for context, and attach the
ZIP (or at least `index.html`) so it has the code. Tell it: "Develop in
`index.html`; the own build is the unmodified file; produce variants with the
`build/` scripts." Note that build/release automation and GitHub-specific
references (PR numbers, release URLs, `gh api`) are specific to this repo and won't
apply verbatim elsewhere — they are history, not required steps.

---

## 14. Maintaining this file

After each working session, update: the "Last updated" line (top), the
chronological story (§10), current builds (§11), pending tasks (§12), and anything
that changed — keeping every section self-contained so a fresh LLM can continue
from this file alone. The owner is given the updated `HANDOFF.md` (and, on request,
a refreshed project ZIP) after each response.

## Continuation checkpoint — v6.2.0 (23 December 2026)

Owner demonstrated the deployed portal to teachers and requested targeted additions:
(1) section heads see their section teachers and who personally marked/not marked;
teachers see their own marking status; (2) preview and monthly attendance report
print/download without separate approval, with accountable output log; (3) all
live-strength dashboard figures consistently apply to the selected historical
day, including deficiency, daily movement and transfers; (4) flags separately
raised and resolved by DQ, Super Admin or concerned clerk; (5) Super Admin can
view all user conversations; (6) dropdown recipients, forwarding, CC, photo
attachment and camera capture. Completed transfer remains final; correcting a
completed move requires a new transfer. The owner declined access to the
GitHub repo for remote builds; supply files and an automatic artifact workflow.

Implementation is in the v6.2 block near the bottom of index.html and merged
Firestore rules. Existing attendance and linked-transfer data models remain.
New collections: mailDirectory (name/role/school/wing/class/section only, with
active state); msgPhotos (compressed, bounded JPEG data, parent-thread
permissions); attPrints (actor, scope, report period, requested output, server
timestamp). Normal backup includes directory and audit; tick photos/documents
to include message photos. The existing full restore window remains the
deliberate exceptional administrative write path. Super Admin oversight is
explicitly disclosed to senders and recipients. Flag resolution is a recorded
system post and keeps the thread. Message photos are copied into a newly
forwarded thread, not a reference to an unrelated thread. Direct/reply updates
use transactional append on Firebase. Up to three photos per post. Camera
availability depends on OS/browser; file picker remains available.

Historical data: the older data model did not retain every mutable value every
day. Reconstruct dated ledger figures and transfer counts from available
timestamps, use exact or explicitly dated snapshots for mutable values, and
mark absent/ambiguous figures rather than inventing them. Historical strength
is based on the archived session and effective ledger available now, and cannot
recover changes erased before snapshots were introduced. New snapshot fields
are collected automatically while Super Admin is online; these are recorded
snapshots, not a guaranteed midnight closing job. No current figures are
substituted into the historical dashboard. Date-filtered attendance outputs
are audited as requests (browser cannot detect physical printing); explicit
account permissions remain. Old report approval outside attendance remains.

Validation: isolated synthetic local browser suites tested the linked transfer
return/re-allotment/approval, section-head oversight, register preview/print/log,
direct message/CC/photo, forwarding, flag resolution, SA oversight, historical
dashboard and mobile camera input. Firestore production-merged rules passed
127 checks, including 43 new checks. No live database, GitHub Pages, repository
or production account was accessed or modified. Native installers require the
included GitHub Actions workflow to run on the owner's repo; the own/demo/paid
web artifacts are included. This handoff is a living technical project backup,
not a verbatim export of every historic chat message.

---

# Continuation — 24 December 2026, v6.3.0

## Latest exact user request

> I want backup of complete chat with everyout, (one which can be used in any other LLM to continue). Remember.
> If a student is transferred from one section or class or school to another, his, attendance history should go along with maybe some other background fill of cells (just to identify), but attendance should be with it.
> Name of teacher should be visible to section head and principals.
> SOme section heads are shown other sections also. Whyyy....?
> Either recheck whole rules or what is the issue, make some provision to edit . each section head should see only her own class.
> Let me give you a sample fee bill and make arrangement for auto generated fee bill to parents number and email.
> What else can be done??

## Implementation decisions / constraints

- Owner operates a live Firebase/GitHub Pages installation. No permission to modify their GitHub account or live Firebase project; deliver versioned artifacts with automatic build workflow instead. Keep existing completed transfers final: further movements are new requests, no reversal. DQ returns transfer to receiving school for re-allotment.
- Prior code represented principals and section heads with the same role, inferred heads only by appointment and used wing-level display filtering; rules authorised whole-school students, attendance and logs. v6.3 uses explicit `headMode`, `headSchool`, `headSections` entries `class|section`; exact legacy tcl/tsec supported. Missing or ambiguous section assignments fail closed for identified heads. Genuine principals retain school-wide oversight. Existing user records with neither an appointment/wing signal nor explicit headMode cannot be distinguished from principals; Super Admin must confirm and edit ambiguous accounts. Scope changes are audited. No school-wide student index for heads. Profile refresh watches scope changes.
- Scoped heads land on Attendance (Today, Monthly register, Mark/amend, Log, Output history) and Messages. All explicit portal message recipients and the Super Admin's global oversight remain supported. Head endorsement is by explicit CC, not legacy whole-school access. Account directory names are available for messages intentionally.
- Source attendance stores original roster `r`, optional `rn` name snapshots and source dates/classes. Re-marking a roster-less legacy register is blocked rather than marking today's roll as historically present. Normal new attendance commits its `att` source plus monthly `attHistory` projection in the same batch; Firestore validates source, status, class and immutable history key. Current school/section authorised staff can read a transferred pupil's history using the stable student ID. Register, print and Excel distinguish prior class/school attendance; duplicate same-day records counted once (current class preferred; all provenance shown in tooltip). Unknown old history is not invented.
- Super Admin can scan/backfill existing attendance one time, idempotently. Only verified per-child evidence (recorded roster, explicit absence, leave or disposal). For annual cross-school promotion copies that intentionally generated a new student ID, backfill copies history where a unique receiving record and placed promotion record corroborate the old ID. Unmatched or ambiguous links remain untouched; run backfill after such legacy-ID promotions. Do not silently infer identity from name alone. A later change to an already copied legacy source does not automatically rewrite an already existing alias snapshot.
- Complete database backup includes attHistory. This software/conversation archive does **not** contain a new live database export. The owner must retain their private live database backup separately. Historical output files and original supplied rules/bundle are preserved in the cumulative archive.
- Fee bill sample not supplied yet; existing bill generator retained. Secure dispatch design stored in docs/FEE-BILL-FOLLOWUP.md; do not claim auto delivery is implemented or sent until exact template, mobile channel and server-side sender are ready.
- Native Windows / Android packages are generated by the existing GitHub Actions artifact workflow on owner upload. Web demo and paid builds included; actual native installers not built in this isolated environment.

## Verification

At the point of packaging, prior linked-transfer unit suite 13/13 passed; Firestore emulator tests 156/156 passed including exact-scope reads/queries, denial across class, missing scope, scope editing, transfer history access, invalid history project, output audit, and a 45-student atomic mark/amend batch. v6.3 browser 8/8 passed (including idempotent backfill); previous v6.2 roles/messages/dashboards/print/mobile regression suite passed. Rules, data and browser tests synthetic only; no production database changes. Follow final verification logs for any later reruns.

# Continuation — 24 December 2026, v6.4.0
User approved implementation of recommendations 1,2,3,4,5,6,8: parental absence alerts, daily missing-mark report, fee billing/reminders, individual pupil timeline, parent portal, scheduled backups, automated monthly performance report. Then requested click any user's name (particularly teachers in the screenshot of daily attendance) to open a message to that person for correcting attendance. Implemented as exact UID quick compose, contextual draft and Messages contact search; no implicit send. Retain server authorization and previous exact scope. Full requirements, setup, verification, limitations and safety decisions: docs/OPERATIONS-V64.md. Preserve separate parent signup, explicit verified guardian links and per-channel consent; no arbitrary client access to parent/fee data or server-owned operational records. Keep live service activation off and prevent duplicate issue/send. User did NOT authorize direct GitHub Actions or live Firebase actions; provide files and automatic workflow. Fee-bill sample has not been supplied; existing three-copy layout kept, new parent PDF based on frozen approved existing bill with generic layout. All real sender credentials, Firebase billing, storage access, native builds and rollout remain owner-controlled.

## 24 December 2026 — v6.4.1 user follow-up
User requests customizable additional fee rows for student(s), class, section, school or all; asks what to do with the CMS ID, wants each school's name on top, and an optional improved format. Keep cumulative portable backup, all outputs and handoff for any LLM. User declined direct GitHub execution earlier; do not touch production. Implemented exact scope picker, reason/estimated impact, per-school bank reference settings with confirmation, frozen IDs, classic 3-copy and modern parent A4, new server-side reconciliation confirmation by DQ/SA before parent bill/reminder dispatch. Existing rates are unchanged. Demo preview uses fictional sample and no private bank ID. See docs/FEE-BILL-V641.md for mechanics and required real bank confirmation; no invented IDs and no real bank/API registration. Existing native build workflow bumped to v6.4.1; no native binaries generated here. Current release includes prior cumulative archive intact.

## v6.4.2 — user request and implementation (24 December 2026)
User: "However, there is **no dedicated former-students subtab** at present. I strongly recommend adding one. (Register) (Data check) (Former Students) (Trash) Do it. Former students, must also have suspended and expelled. implement all recommendations"
Preceding requests: choose custom backup folder; why category re-verification in Setup/Backup; archive all students who left the school system. Prior recommendation: user-controlled folder/schedule/verified file/history; move category verification to Data check; former register, leaving certificates and monthly/annual withdrawal report.
Implemented cumulative source as described in docs/FORMER-AND-BACKUP-V642.md. Suspended pupils are on roll until separately withdrawn; expulsion uses exact student and DQ-approved withdrawal. Internal transfers are not permanent withdrawals. Historical data retained; no live project access or reset. Server-owned collections protected; verified local backup includes them but browser restore excludes them. Native Windows commands require build and actual platform verification. Android may fall back to download and verify. Existing build workflow builds all three editions; no native binaries built or signed here.

## v6.4.3 — user request and implementation (24 December 2026)

Latest user messages:
> why upload limit is max 3 photos, it should be more, as much as possible.
> Then when we hover from any teacher, it might take the text, but, it should not prefil the msg body.
> Student name, if we have to highlight in the box may be linkable.
> How the updates work??? when people either installed exe or apk in their phones, how I will enforce new update to all the users? It should be pop up immediately and on clicking, it must install newest version.
> where is the track and trace of conversation between people? There must be a sub tab in messages where I must see the conversation of anyone. and even put some filters for words to avoid any adult conversation.
> while selecting To or CC recipients, search option must be enabled.
> 1 major clarification. SA and DQ Office are not part of Regional Directorate... Rather part of Managing HQ. So change the tags accordingly. However, Keep SA zoomed out of anyone.
> in Regional Directorate, we have RD, who is also Dir Academics & Trg, she is responsible for all the teachers, academics, their enrolment and trg etc. Then we have Dir Adm & Security. He is boss of all the clerks, and other ancillary staff... Both these directors have 1 deputy director each. So see, if there accounts are made accordingly or not. else make theirs.
> on the main page, why it is only giving this for print. Instead I wanted a bird eye view report ...you know what I am talking about.
> Why it is showing Qs mark in transfer in transit box?
> also add check for updates option in drop down..... I think, if someone misses, he can do from there.

See ADVANCEMENT-V643.md and UPDATES.md for implementation and decisions. No production access or account modifications. 13/13 transfer isolated tests, 4/4 new isolated checks, 16/16 Functions unit tests. Actual native builds, emulator and browser UI not verified in current environment (browser binary missing); CI added explicit tests and build/release gates. The source is the latest cumulative package, not a rewrite. Portable chat archive preserves all prior available material; older unavailable exact chat messages are not reconstructed as verbatim.
