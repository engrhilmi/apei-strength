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
