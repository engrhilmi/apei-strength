#!/usr/bin/env node
/* Patch a Capacitor-generated android/app/build.gradle to sign the release build
 * with a keystore, reading the passwords from environment variables at build time:
 *   SP_KS_PW, SP_KEY_ALIAS, SP_KEY_PW   (storeFile = app/release.keystore)
 * Only used by CI when the ANDROID_KEYSTORE_* secrets are set; without them the
 * build falls back to a debug APK and this script never runs.
 *
 *   node build/android-sign.js <path/to/android/app/build.gradle>
 */
const fs = require("fs");
const f = process.argv[2];
if (!f) { console.error("usage: node build/android-sign.js <build.gradle>"); process.exit(1); }
let g = fs.readFileSync(f, "utf8");

if (g.includes("signingConfigs {")) { console.log("signingConfigs already present — nothing to do"); process.exit(0); }

const sc = `
    signingConfigs {
        release {
            storeFile file("release.keystore")
            storePassword System.getenv("SP_KS_PW")
            keyAlias System.getenv("SP_KEY_ALIAS")
            keyPassword System.getenv("SP_KEY_PW")
        }
    }`;

// insert signingConfigs right after the opening of the android { } block
if (!/android\s*\{/.test(g)) { console.error("could not find 'android {' block"); process.exit(1); }
g = g.replace(/android\s*\{/, (m) => m + sc);

// point the release buildType at the signing config
if (/buildTypes\s*\{\s*release\s*\{/.test(g)) {
  g = g.replace(/buildTypes\s*\{\s*release\s*\{/, (m) => m + "\n            signingConfig signingConfigs.release");
} else {
  // no release buildType present — add one
  g = g.replace(/android\s*\{/, (m) => m + "\n    buildTypes {\n        release {\n            signingConfig signingConfigs.release\n        }\n    }");
}

fs.writeFileSync(f, g);
console.log("patched release signing into", f);
