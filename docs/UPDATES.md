# Managed installed-app updates — v6.4.3

## What users see
- Standard signed native editions (own, demo, licensed paid) check their own channel at startup, on resuming the app and every 60 seconds while active. **Account menu → Check for updates** also checks on demand.
- A published new version shows a mandatory full-screen installation prompt. One five-minute grace period lets users finish current work. Windows downloads and verifies the Tauri-signed installer and starts installation; Android downloads and SHA-256 checks the release APK and invokes the system installer. Android may first require allowing installs from Strength Portal, followed by the installation approval. Android verifies the installed package signing identity. Neither OS confirmation nor device security is bypassed.
- An offline, closed or old application which lacks these updater commands cannot be remotely forced to update. First manually install the new signed updater-enabled installer on every legacy device. This cannot be retrofitted to an old EXE/APK. Do not uninstall a working app as a routine update; synchronise data and take backups first. Firebase data remains in the same project, but unsaved changes, local files, demo data and unsynchronised settings are not guaranteed across uninstall or reinstall.
- All channels use the existing package/application identity for in-place upgrades. They are not separate co-installable apps on one device; never deliberately replace an own installation with a demo/paid build.
- Web/PWA retains its service worker update path; the menu can request a refresh. The online release mechanism is for signed native installers, not the OTA experimental workflow.

## One-time signing configuration (if not already configured)
In the EXISTING GitHub repo → Settings → Secrets and variables → Actions → New repository secret. Reuse existing keys: do not generate replacements if you have already released signed apps.
- ANDROID_KEYSTORE_BASE64 (base64 of your existing keystore)
- ANDROID_KEYSTORE_PASSWORD
- ANDROID_KEY_ALIAS
- ANDROID_KEY_PASSWORD
- TAURI_UPDATER_PUBKEY (public key from your Tauri updater key pair)
- TAURI_SIGNING_PRIVATE_KEY (contents of corresponding private key)
- TAURI_SIGNING_PRIVATE_KEY_PASSWORD (if key is password-protected)
- SP_PAID_LICENSE_SECRET (same stable paid licence-manager secret used by your licensed standard paid edition; use a dedicated value, never your Firebase or personal password). The paid licence gate is client-side and not tamper-proof.

If you have never signed apps before, create and securely archive one Android keystore and one Tauri key pair. See [Android signing](https://developer.android.com/studio/publish/app-signing) and [Tauri updater](https://v2.tauri.app/plugin/updater/). An older debug APK signed with a different key cannot be updated in place: export/synchronise local data before replacing it. The Tauri signing key is an updater signature key, not a Windows Authenticode certificate; Windows may still show publisher/security warnings. If keys are missing, routine artifact builds may still create test binaries, but managed publication is blocked.

## Automatic build and release
1. Upload the contents of UPLOAD-TO-GITHUB to your existing repository (keep existing secrets, Firebase settings and user data). Publish the updated Firestore rules and deploy existing matching Functions where not already deployed.
2. **Actions → Build all Strength Portal editions (Windows + Android)** runs automatically on source changes and creates six downloadable artifact ZIPs. It only builds/test-checks, and does **not** push a mandatory update. Open a green run, then Artifacts. This generates OWN, DEMO, FULL/paid EXE (installer and portable) and APK. The ordinary FULL artifact is the existing generic unlicensed/deferred buyer-configuration build; it does not contain the managed paid channel.
3. To intentionally issue an enforced update, choose **Actions → Publish signed mandatory updates (all 3 editions) → Run workflow → main**. It checks secrets, runs regressions, builds all six signed artifacts, uploads immutable-version release assets and publishes edition-specific update manifests under the managed-own, managed-demo and managed-full releases. The publication workflow checks that the repo is public because native clients have no private GitHub tokens. Never make a repo containing confidential backups or real student data public to satisfy this requirement; use a deliberately public signed-distribution repo or adapt hosting before publishing.
4. Users with the new standard signed apps will see the prompt on their next check. For later releases, increment the semver in Tauri config, Cargo, source display version, SW cache and Functions package; Android versionCode is calculated from semver. Run the managed workflow only after release readiness. Never reuse a published version.
5. For paid distribution, first use the managed FULL build and the matching activation key. A buyer's own Firebase config stored on device is preserved during normal in-place upgrades. Baked customer Firebase, custom branding, custom licence secrets and other bespoke editions are deliberately not enrolled into the generic managed channel. They require separate release channels and matching configuration/keys. Managed DEMO is the standard 30-day multi-school evaluation; the expiry is generated by the existing demo builder, not a perpetual licensed release. Do not share your own live configuration with demo or paid users.

Release assets are published to GitHub Releases; the native apps fetch the stable per-edition manifest directly over HTTPS. No release secret is sent from the client. The Android manifest includes edition, versionCode, APK URL and SHA-256. Tauri uses the edition-specific updater endpoint and verifies the updater signature.

## Verification limits (24 Dec 2026)
New app source, packaging generators, workflow and regression tests are included. Native Windows/Android installers were not compiled or installed in this editing environment. Chromium executable and Firestore emulator runtime were absent here. The release workflow gates publication on browser tests, Functions tests, Firestore emulator tests, and successful native builds. No GitHub access, Actions execution, release publication, live Firebase writes or account changes were performed.
