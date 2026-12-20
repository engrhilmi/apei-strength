# iOS — what it takes, and what's ready

**Short version:** iPhones/iPads **cannot sideload** apps the way Android does.
There is no "download the file, allow unknown sources, install." Every iOS app
must be **code-signed** with a **paid Apple Developer account ($99/year)** and
delivered through **TestFlight** (testing, up to 10,000 people) or the **App
Store**. That is an Apple rule, not a limitation of this project.

## What's already set up

- The app is cross-platform via Capacitor, and the **iOS target is scaffolded**:
  `@capacitor/ios` is a dependency and there's a workflow
  **`.github/workflows/ios.yml`** (Actions → "Build iOS (scaffold)" → Run).
- That workflow builds the web app (demo / full / own), generates the iOS app
  icons, and **compiles the iOS project on a Mac runner (simulator build, no
  signing)** — i.e. it proves the iOS app is valid and ready to ship.
- What it does **not** do yet: produce an installable app for a real iPhone. That
  needs your Apple account + signing (below).

## When you get an Apple Developer account

1. Enroll at <https://developer.apple.com/programs/> ($99/year).
2. In App Store Connect, create the app record (bundle id `com.strengthportal.app`,
   or your own).
3. Create a **Distribution certificate** (`.p12`) and a **provisioning profile**.
4. Add these as GitHub repo **Secrets**:
   - `APPLE_CERT_P12` — the certificate, base64-encoded
   - `APPLE_CERT_PASSWORD` — its password
   - `APPLE_PROV_PROFILE` — the provisioning profile, base64-encoded
   - `APPLE_TEAM_ID` — your 10-character Apple Team ID
   - (for automatic TestFlight upload) an **App Store Connect API key**:
     `ASC_KEY_ID`, `ASC_ISSUER_ID`, `ASC_API_KEY` (base64 `.p8`)
5. Tell me — I'll add the signed **archive → export .ipa → upload to TestFlight**
   steps to `ios.yml`. From then on, "Run workflow" produces a TestFlight build you
   can install on real devices and submit to the App Store.

## Selling on iOS is different

On Windows/Android you hand over a file + a licence key. On iOS you can't: apps
come from the App Store. Options:
- **Free app + your existing licence-key gate** inside it (users still connect
  their backend / enter a key). Simplest; keeps your current model.
- **Paid app** or **in-app purchase** through Apple (Apple takes 15–30%).
- **TestFlight** for a small/controlled set of buyers without full App Store review.

My recommendation: keep **Windows + Android** as the primary sellable products
(they fit the file + licence-key model perfectly), and add iOS via TestFlight /
App Store only when there's clear demand — the scaffold means that's a short step,
not a rebuild.
