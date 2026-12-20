# Building and distributing Strength Portal

Your live app in `index.html` is never changed by any of this. Every build is
produced from it by scripts in `build/`, which also strip out your real data and
database key and remove all organisation-specific wording.

---

## Demo (view-only trial) — to advertise

```bash
node build/make-demo.js --dataset=multi --days=30 \
  --kill-url="https://YOURSITE/licenses.json" \
  --contact="Sales — 03xx-xxxxxxx"
```
- `--dataset` `multi` (several schools) or `single` (one school)
- `--days` baked-in hard expiry
- `--kill-url` optional online off-switch (see below)
- Output: `dist/demo-<dataset>/index.html`
- Contains ~240 civilian sample students so a prospect can explore every screen.
  No real data is ever included.

### Online off-switch (works for demo **and** paid copies)
1. Open `build/licence-manager.html` in a browser.
2. Each copy you hand out has a licence **id** (demo ids are printed by the build;
   paid-key ids appear automatically when you generate keys — see below).
3. To stop a copy: **Revoke** it (or set an expiry), **Download licenses.json**,
   upload it to the URL you used as `--kill-url`.
4. The copy locks on its next online open. Offline, the baked-in date still applies.

---

## Full (paid Super Admin copy) — for buyers

```bash
# Buyer connects their own Firebase at first run:
node build/make-full.js --owner="Your Company"

# OR you set up / sell them hosting and bake their Firebase in:
node build/make-full.js --firebase=buyer-fb.json --owner="Your Company"
```
- Code is obfuscated and carries a copyright header.
- Your real data and database key are stripped out.
- Output: `dist/full/index.html`
- Get a buyer's Firebase config: Firebase console → Project settings → Your apps
  → Web app → the `firebaseConfig` object (save as JSON for `--firebase`).

### Licence-key activation — "what key do I give them?"

By default a paid copy just runs (possession = licence). To require a **key**
before it activates — so a buyer can't freely re-share the file — build it with a
secret:

```bash
node build/make-full.js --owner="Your Company" \
  --license-secret="pick-a-long-secret-phrase" \
  --kill-url="https://YOURSITE/licenses.json"
```

Then produce the keys you sell:

1. Open `build/licence-manager.html`.
2. In **"1 · Generate licence keys"**, paste the **same** `--license-secret`,
   choose **how many copies** (1–1000 — this is your bulk option), optionally an
   expiry date and a customer note, and click **Generate**.
3. You get keys like `SP-5D5CC4B3-0-D37CE008`. **Download keys (CSV)** to keep a
   record, and hand one key to each buyer.
4. On first launch the paid copy shows an **Activate** screen. The buyer pastes
   their key once; it is checked on the device (no server needed) and the app
   opens with full Super Admin rights. The first account they create on their
   own Firebase becomes the Super Admin.

How it protects you:
- The key is verified with HMAC-SHA256 against your secret, which lives only
  inside the **obfuscated** build — buyers can't read the code or mint their own
  keys.
- Every key carries its own id, already added to the Licence Manager list, so you
  can **Revoke** or **expire** a single copy later via `licenses.json` (the online
  kill-switch) — useful for refunds, chargebacks, or a lapsed subscription.
- One secret serves all your keys. Use a different secret per customer/batch only
  if you want keys from one batch to be useless in another's build.

---

## Windows EXE + Android APK

Push to GitHub, then **Actions → Build EXE + APK → Run workflow**. Choose
`variant` (demo/full) and the options (for a gated paid copy, fill in
`license_secret` and optionally `kill_url`), run it, and download the `.exe` and
`.apk` from the finished run's **Artifacts** (or the **Releases** page). The EXE
comes as a Setup installer plus a portable zip; the APK is debug-signed (installs
via "allow unknown sources", normal for a side-loaded app).

---

## Single-school vs multi-school

The same build serves both. The demo `--dataset=single` ships one school; `multi`
ships several. The paid copy adapts to however many schools the buyer sets up.

---

## Honest limits

- Obfuscation stops casual copying; no client-side app is uncrackable by an
  expert — the copyright/licence notice is the legal backstop.
- A baked-in date or an offline key check can be bypassed by a determined user
  (device clock, local storage); the **online kill-switch** is the
  tamper-resistant layer, so set `--kill-url` for anything you sell.

---

## "Windows protected your PC" (SmartScreen) — what it means

When you run the `.exe`, Windows may show a blue **"Windows protected your PC /
Microsoft Defender SmartScreen prevented an unrecognized app from starting"**
box. **This is normal and does not mean the app is unsafe or broken.** It appears
for *any* Windows app that is **not code-signed** with a paid certificate and has
not yet built up download "reputation" — including brand-new builds of perfectly
good software.

### To run it now
Click **More info** → **Run anyway**. (If "Run anyway" is missing, the window may
be hiding it — click *More info* first.) You only need to do this once per build
on a machine.

### To make the warning go away for your buyers (optional)
The warning is tied to the EXE not being **Authenticode code-signed**. Options,
cheapest to most trusted:

1. **Live with it** — tell users to click *More info → Run anyway*. Fine for your
   own schools; a bit unprofessional for paying customers.
2. **Azure Trusted Signing** (~US$10/month) — Microsoft's cloud code-signing.
   Cheapest way to get signed builds; removes the "unrecognized app" wording once
   reputation accrues. Needs a registered business/identity.
3. **OV code-signing certificate** (~US$150–300/year, e.g. Sectigo/DigiCert) —
   signs the EXE; SmartScreen warning fades as downloads build reputation.
4. **EV code-signing certificate** (~US$300–500/year) — removes the SmartScreen
   warning **immediately** (instant reputation). Best for a product you sell.

Once you have a certificate, the Tauri Windows build can sign automatically in
CI (same pattern as the Android keystore: add the cert as a secret, and the build
step signs when the secret is present). Ask the assistant to wire this up when
you have the certificate — it is not enabled yet because it needs your cert.

> The macOS/iOS equivalent is Apple notarisation/signing, which needs the paid
> Apple Developer account (see `IOS.md`). Android APKs don't get this warning;
> they use "allow unknown sources" instead.
