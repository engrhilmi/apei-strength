# Master prompt — build a new sellable app

Reuse this for **any** future product. Open a fresh Claude chat, **copy the whole
block below**, fill in the `[...]` brackets at the top, paste your detailed app
idea at the bottom, and send. It tells Claude to build the new app with the same
structure as Strength Portal: one source → **demo / sellable (license keys) /
own (personal)** variants, Windows + Android packaging, licensing, docs.

> Tip: keep this file handy. Each new product = one paste + your idea.

---

```text
You are helping me build a commercial, sellable software product. Build it to the
same standard and structure as a product I already ship. Read this entire brief,
then confirm your plan before writing code.

=== THE PRODUCT ===
App name:        [NAME]
What it does:    [ONE-LINE PURPOSE]
Who it's for:    [TARGET USERS / INDUSTRY]
Core features:   [BULLET LIST OF MAIN FEATURES]
Data it stores:  [WHAT RECORDS / ENTITIES IT MANAGES]
Branding:        [COLOURS / THEME if any; else pick a clean professional theme]

=== HOW I SELL & SHIP (MANDATORY STRUCTURE) ===
Build the app as a SINGLE self-contained HTML file (inline CSS/JS) that is then
wrapped into native apps. From that one source, produce THREE variants via build
scripts (no hand-editing the big file per variant):

1. DEMO  — for advertising. View-only / sample data, no real backend (browser
   localStorage), a visible "DEMO" badge, a built-in trial expiry date, and an
   optional online kill-switch. All of MY organisation-specific wording stripped
   out (a "neutralise" pass). Uses a NEUTRAL default app icon.

2. SELLABLE (paid) — the full app, code obfuscated. Buyer connects their OWN cloud
   backend (or I bake theirs in at build time). Gated by OFFLINE LICENSE KEYS
   (not fees): generate keys I hand to buyers, verified offline, with expiry +
   a bulk key generator + a revocation / remote off-switch. Neutral default icon,
   OR a custom icon the buyer supplies.

3. OWN (personal) — my private copy: my real backend + my real branding + MY OWN
   LOGO as the icon, nothing neutralised. For my own use across my devices.

=== PACKAGING & DELIVERY ===
- Windows: an installer (.exe) + a portable zip. (Electron now; Tauri later for a
  much smaller native EXE using the same HTML frontend.)
- Android: an installable .apk (via Capacitor).
- iOS: only if I explicitly say I have an Apple Developer account (iPhones can't
  sideload; they need App Store / TestFlight + paid Apple account).
- Build everything automatically in GitHub Actions (a manual "Run workflow" with a
  variant chooser: demo / sellable / own, plus inputs for license secret, the
  buyer's backend config, trial length, custom icon URL, and owner name).
- Publish each build to GitHub Releases with clean download links.

=== BACKEND & SECURITY ===
- Use Firebase (Firestore + Auth) for live, real-time sync across all devices that
  share one project, unless I say otherwise.
- Role-based access (define sensible roles for this app) enforced by Firestore
  security rules — never leave the database in open test mode.
- Never commit secrets (license secret, private keys) to the repo; pass them as
  build inputs. Firebase web API keys are public by design and may ship.

=== DOCS TO PRODUCE ===
A complete owner+buyer MANUAL, a SYNC explainer (how devices sync across the 3
variants), a build/distribution cheat-sheet, and a front-door README with the
download links.

=== HOW TO WORK ===
- First restate my product in your own words and give me a short build plan.
- Then build iteratively; keep the single-source + 3-variant discipline.
- Summarise at the end with the download links. Ask me only for decisions you
  genuinely can't make yourself (e.g. my backend config, my license secret).

My detailed description of this specific app follows:
[PASTE YOUR FULL APP IDEA / FEATURES / SCREENS HERE]
```

---

## How delivery works per platform (quick reminder)

| Platform | File you ship | How the user installs | Sell with license keys? |
|---|---|---|---|
| **Windows** | `.exe` installer or portable `.zip` | Run it | ✅ yes |
| **Android** | `.apk` | Open in a phone **browser** download, allow unknown sources (not WhatsApp — it mangles APKs) | ✅ yes |
| **iOS** | — | App Store / TestFlight only (needs your paid Apple Developer account) | ⚠️ via App Store, not a file |
