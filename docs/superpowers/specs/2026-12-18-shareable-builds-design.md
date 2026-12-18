# Shareable, trial-locked builds of APEIs Strength Portal

Date: 2026-12-18

## Intent and why

Turn the existing single-file web app into something the owner can **sell to school
managing bodies** (single-school and multi-school). Two audiences:

1. **Prospects** — get a **view-only demo** full of invented sample data so they can
   see how the system works, with no real data inside. The demo **expires**, and the
   owner can **switch it off early** if the prospect doesn't buy.
2. **Buyers** — get the **full Super Admin** app, with the code **obfuscated** so it
   can't easily be read, copied, or modified, and a bundled **licence notice**
   asserting the owner's copyright.

Both are delivered as a **Windows EXE** (runs without installing) and an **Android APK**.
The owner's live production app is untouched.

## Honest limits (agreed with owner)

- **Reverse engineering can't be made impossible.** The app is HTML/JS; whatever is
  wrapped in the EXE/APK runs on the buyer's machine and can, by a determined expert,
  be extracted. Obfuscation makes it unreadable gibberish and stops casual copying and
  cheap cloning; the licence agreement is the legal backstop. We do not claim it is
  uncrackable.
- **Offline expiry is bypassable.** A baked-in date can be defeated by changing the
  system clock or clearing storage. That's why we add the online kill-switch on top.

## Goals

- One source → multiple **build variants** produced by a script, not by hand-editing
  the 1.5 MB `index.html`.
- `demo` variant: sample data, read-only, DEMO banner, expiry (both mechanisms), no
  live production Firebase, AI features off.
- `full` variant: Super Admin, obfuscated, no expiry, licence notice.
- Sample data in **two flavours**: a single-school set and a multi-school set.
- Expiry = **hard baked-in date** + **online kill-switch** the owner controls.
- Package each variant as **portable Windows EXE** and **Android APK**.

## Non-goals

- Not changing how the real production app works.
- Not an uncrackable DRM scheme. Not per-seat activation servers.
- Not an app-store submission (side-loaded APK / portable EXE only).

## Approaches considered

**Producing variants**
- *(A) Hand-edit copies* — unmaintainable for a 9,000-line file. Rejected.
- *(B chosen) Build script* — a Node script reads `index.html`, swaps the Firebase
  config, swaps `SEED` for sample data, injects a `BUILD` config block (type, expiry
  date, licence id, kill-switch project), adds the lock/banner/read-only logic, then
  obfuscates. Writes `dist/<variant>/index.html`. Repeatable, auditable.

**Packaging**
- *(Electron)* portable EXE; mature, ~90 MB output, builds cleanly on a Windows CI
  runner. Chosen for EXE.
- *(Capacitor/WebView wrapper)* for APK; needs Android SDK + Gradle, which this
  container can't easily obtain, so the APK (and, for reliability, the EXE too) are
  **built by GitHub Actions** and downloaded as release artifacts. I'll build and let
  you preview the obfuscated web app here so you can see it work before CI packaging.

**Expiry**
- *(chosen: both)* On boot: if `now > BUILD_EXPIRY` → lock screen. Also store
  last-seen time; if the clock jumps backwards past it, treat as tampering and lock.
  Separately, if online, read this copy's own licence doc from a **separate, minimal
  Firebase project** (holds licence flags only, never any school data); if it says
  revoked/expired → lock, and cache the result for offline opens. Offline falls back
  to the baked-in date.

## How it works (the parts decided)

- **Variants:** `node build.js demo --dataset=multi --expires=2027-02-01 --id=ABC123`
  and `node build.js full`. Output in `dist/`.
- **Lock screen:** full-page overlay — "This trial copy has ended. Contact
  <owner> to purchase." No data reachable behind it.
- **Read-only (demo):** all write paths (`Local.apply` / `DB.apply`) are intercepted
  and show "Demo — view only"; navigation and every screen stay open. *(Alternative
  not taken: allow local edits that reset on reload. Picked read-only per your "view
  only"; easy to switch.)*
- **Kill-switch:** each demo built with a unique licence id. A separate Firebase
  "licence" project has one doc per id (`{active, expires}`). Set `active:false` to
  kill a specific copy at its next online open.
- **Obfuscation:** `javascript-obfuscator` over the inline script; comments and the
  design "VOICE/IDEA" notes stripped; a short licence/copyright header kept.
- **Sample data:** invented school names, randomised strengths, a few weeks of
  admissions/withdrawals/transfers, a waiting list, leave requests — enough to show
  every role (Super Admin, DQ Office, Principal, Clerk, Teacher, view-only).

## Left to the builder / one open question for you

- **The full (paid) copy's data store.** The demo is self-contained. A real buyer
  needs somewhere to keep real data. Two options, decide later (does **not** block the
  demo):
  1. *Single-machine, offline* — paid copy runs in local mode, data lives on that one
     computer. Simplest; no cloud; no multi-user.
  2. *Buyer's own cloud* — you set up a Firebase project per buyer and paste its key
     into their build. Multi-user, multi-device; a little setup per sale.

  I'll build the demo first; we settle this before I package the paid copy.
