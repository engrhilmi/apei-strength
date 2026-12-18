# Building and distributing APEIs Strength Portal

Your live app in `index.html` is never changed by any of this. All builds are
produced from it by scripts in `build/`.

## Demo (view-only trial) — to advertise
```bash
node build/make-demo.js --dataset=multi --days=30 \
  --kill-url="https://YOURSITE/licenses.json" \
  --contact="APEIs — 03xx-xxxxxxx"
```
- `--dataset` `multi` (several schools) or `single` (one school)
- `--days` baked-in hard expiry
- `--kill-url` optional online off-switch (see below)
- Output: `dist/demo-<dataset>/index.html`

### Online off-switch
1. Open `build/licence-manager.html` in a browser.
2. Add each copy you hand out (its licence id is printed by the build).
3. To stop a copy: **Revoke** it (or set an expiry), **Download licenses.json**,
   upload it to the URL you used as `--kill-url`.
4. The copy locks on its next online open. Offline, the baked-in date still applies.

## Full (paid Super Admin copy) — for buyers
```bash
# Buyer connects their own Firebase at first run:
node build/make-full.js --owner="APEIs"

# OR you set up / sell them hosting and bake their Firebase in:
node build/make-full.js --firebase=buyer-fb.json --owner="APEIs"
```
- Code is obfuscated and carries a copyright header.
- Your real data and database key are stripped out.
- Output: `dist/full/index.html`
- Get a buyer's Firebase config: Firebase console → Project settings → Your apps
  → Web app → the `firebaseConfig` object (save as JSON for `--firebase`).

## Windows EXE + Android APK
Push to GitHub, then **Actions → Build EXE + APK → Run workflow**. Choose
`variant` (demo/full) and the options, run it, and download the `.exe` and `.apk`
from the finished run's **Artifacts**. The APK is debug-signed (installs via
"allow unknown sources", normal for a side-loaded app).

## Honest limits
- Obfuscation stops casual copying; no client-side app is uncrackable by an
  expert — the copyright/licence notice is the legal backstop.
- A baked-in date alone can be bypassed by changing the device clock; the online
  off-switch is the tamper-resistant layer.
