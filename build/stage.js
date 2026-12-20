#!/usr/bin/env node
/* Stage the app icons + PWA manifest the wrapped app refers to into a target dir.
 * Used by the GitHub Actions build for both the EXE and the APK.
 *
 *   node build/stage.js <targetDir> [--icon=<path>] [--name="App Name"]
 *
 * --icon  source square PNG to use as the app icon. Resized (jimp) into
 *         icon-192.png + icon-512.png in the target dir. Defaults to the
 *         neutral default icon (build/assets/icon-neutral.png). Buyers can
 *         pass their own logo here; the personal/own build passes the crest.
 * --name  display name written into the staged PWA manifest. Defaults to the
 *         neutral "Strength Portal".
 */
const fs = require("fs");
const path = require("path");
const Jimp = require("jimp");

const ROOT = path.resolve(__dirname, "..");

const args = process.argv.slice(2);
let target = null, iconArg = null, nameArg = null;
for (const a of args) {
  if (a.startsWith("--icon=")) iconArg = a.slice(7);
  else if (a.startsWith("--name=")) nameArg = a.slice(7);
  else if (!a.startsWith("--")) target = a;
}
if (!target) { console.error('usage: node build/stage.js <targetDir> [--icon=<path>] [--name="App Name"]'); process.exit(1); }

const dir = path.resolve(ROOT, target);
fs.mkdirSync(dir, { recursive: true });

const DEFAULT_ICON = path.join(ROOT, "build", "assets", "icon-neutral.png");
let iconSrc = iconArg ? path.resolve(ROOT, iconArg) : DEFAULT_ICON;
if (!fs.existsSync(iconSrc)) {
  console.error("icon source not found:", iconSrc, "- falling back to default");
  iconSrc = DEFAULT_ICON;
}
const appName = nameArg || "Strength Portal";

(async () => {
  // Resize the chosen icon into the two sizes the app refers to.
  if (fs.existsSync(iconSrc)) {
    let img;
    try { img = await Jimp.read(iconSrc); }
    catch (e) {
      console.error("could not read icon", iconSrc, "- using default:", e.message);
      img = await Jimp.read(DEFAULT_ICON);
    }
    for (const sz of [192, 512]) {
      const out = path.join(dir, `icon-${sz}.png`);
      await img.clone().cover(sz, sz).writeAsync(out);
      console.log("staged icon", `icon-${sz}.png`, "from", path.relative(ROOT, iconSrc));
    }
  } else {
    // last resort: copy any pre-existing icons from repo root
    for (const f of ["icon-192.png", "icon-512.png"]) {
      const src = path.join(ROOT, f);
      if (fs.existsSync(src)) { fs.copyFileSync(src, path.join(dir, f)); console.log("copied", f); }
    }
  }

  // write a PWA manifest into the packaged app (don't touch the source
  // manifest, which belongs to the owner's own live deployment)
  const mSrc = path.join(ROOT, "manifest.webmanifest");
  let m = {};
  if (fs.existsSync(mSrc)) { try { m = JSON.parse(fs.readFileSync(mSrc, "utf8")); } catch (e) {} }
  m.name = appName;
  m.short_name = appName;
  fs.writeFileSync(path.join(dir, "manifest.webmanifest"), JSON.stringify(m, null, 1));
  console.log("staged manifest.webmanifest (name:", appName + ")");
})().catch(e => { console.error(e); process.exit(1); });
