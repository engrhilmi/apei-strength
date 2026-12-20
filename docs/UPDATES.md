# Issuing updates to installed apps

Updating is safe: **all data lives in Firebase**, so updating or reinstalling any
copy never loses anything. This covers how new *code* reaches each platform.

There are four mechanisms, from "works today, zero setup" to "fully automatic".

---

## 0. Web app — already automatic ✅
The app is a PWA with a service worker. Redeploy the web app and every web/PWA
user gets the new version on next visit (with a *"newer version ready — reload"*
prompt). Nothing to set up.

---

## 1. "Update available" banner (built in, cross-platform) ✅
Every demo/paid build already checks your **`licenses.json`** (the kill-switch URL
you pass as `kill_url`) on launch. If that file advertises a newer version, the app
shows a dismissible **"A newer version (X) is available — Download update"** bar.

**How to use it:** each build is stamped with a version = the GitHub **run number**.
When you publish a newer build, edit your hosted `licenses.json` to add:

```json
{
  "latest": 20,
  "url": "https://github.com/engrhilmi/apei-strength/releases/latest",
  "revoked": [],
  "expires": {}
}
```

- `latest` = the run number of the newest build (shown in the Actions run and the
  release title, e.g. "build 20").
- `url` = where to download it.

Any installed copy whose own version is lower shows the banner and links there. No
per-device work; you just update one JSON file. (The **own** build is unmodified so
it has no banner — use the web app or OTA for your own devices.)

---

## 2. Android: make updates actually install (release keystore) ⚠️ important
By default the APK is **debug-signed**, and Android **refuses to update** an app
when the new file's signature differs — buyers would see *"App not installed"*.
To ship updatable Android apps, every build must be signed with **one stable
keystore**.

**One-time setup:**

1. Create your keystore (keep this file safe forever — losing it means you can
   never update the app again):
   ```bash
   keytool -genkey -v -keystore strength-portal.keystore -alias strengthportal \
     -keyalg RSA -keysize 2048 -validity 10000
   ```
2. Base64-encode it:
   ```bash
   base64 -w0 strength-portal.keystore > keystore.b64    # macOS: base64 -i ...
   ```
3. In GitHub → repo **Settings → Secrets and variables → Actions**, add:
   - `ANDROID_KEYSTORE_BASE64` = contents of `keystore.b64`
   - `ANDROID_KEYSTORE_PASSWORD` = the store password you chose
   - `ANDROID_KEY_ALIAS` = `strengthportal`
   - `ANDROID_KEY_PASSWORD` = the key password you chose

From then on, the build produces a **signed release APK** automatically; installing
a newer one updates in place. (No secret = debug APK, fine for testing only.)

---

## 3. Windows: Tauri auto-updater (optional, hands-off)
The app can check for, download and install updates itself on launch.

**One-time setup:**

1. Generate an updater key pair:
   ```bash
   npm install -g @tauri-apps/cli@^2
   tauri signer generate -w strength-portal.updater.key
   ```
   It prints a **public key** and writes a **private key** file (+ you set a
   password). Keep the private key safe.
2. Host an update manifest `latest.json` somewhere (e.g. a GitHub Pages page or any
   static host) — format in the [Tauri docs](https://v2.tauri.app/plugin/updater/).
3. Add to GitHub:
   - Secret `TAURI_SIGNING_PRIVATE_KEY` = contents of the private key file
   - Secret `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` = its password
   - Secret `TAURI_UPDATER_PUBKEY` = the public key
   - Variable `TAURI_UPDATER_ENDPOINT` = the URL of your `latest.json`

With those set, the Windows build turns the updater on, signs the installer, and
attaches a `.sig` to the release; point your `latest.json` at the new installer +
its signature. (Nothing set = a normal, non-updating build.)

---

## 4. Android/iOS: Capgo OTA (optional, fully automatic, no reinstall)
Because the whole app is web content, **Capgo** can push a new `index.html` to
already-installed apps — they update silently on next launch, no new APK.

**One-time setup:**

1. Create a free account at [capgo.app](https://capgo.app) and get your **API
   token**; register the app (id `com.strengthportal.app`).
2. Add GitHub secret `CAPGO_TOKEN` = that token.
3. In `packaging/capacitor/capacitor.config.json`, set
   `plugins.CapacitorUpdater.autoUpdate` to `true` and rebuild/redistribute the APK
   **once** (so installed apps know to pull OTA bundles).
4. From then on, push updates any time with **Actions → "Push OTA update (Capgo)"**.
   No token = the workflow does nothing.

> Note: the Capgo plugin raises the Android minimum to **API 23 (Android 6.0, 2015)**,
> which covers essentially all devices in use. The build also pins `androidx.work`
> (a Capgo dependency) to the last release that compiles against Android SDK 34, the
> version Capacitor 6 uses. Both are handled automatically in the build.

> Best fit: the "buyer connects their own Firebase" model, where the app code is
> identical for everyone. If you bake a different Firebase per buyer, OTA would push
> one code base to all — keep baked-per-buyer copies on manual/keystore updates.

---

## Which to use?

| You want… | Use |
|---|---|
| Zero setup, people click to update | **#1 banner** (+ #0 for web) |
| Android updates that install cleanly | **#2 keystore** (do this before selling) |
| Windows updates with no manual download | **#3 Tauri updater** |
| Silent, automatic phone updates | **#4 Capgo OTA** |

Recommended order: **#2 keystore + #1 banner now**; add **#3/#4** when you want
updates to be fully hands-off.
