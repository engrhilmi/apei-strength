#!/usr/bin/env node
/* Copy the icons + manifest the wrapped app refers to into a target dir.
 * Used by the GitHub Actions build for both the EXE and the APK.
 *   node build/stage.js <targetDir>
 */
const fs = require("fs");
const path = require("path");
const ROOT = path.resolve(__dirname, "..");
const target = process.argv[2];
if (!target) { console.error("usage: node build/stage.js <targetDir>"); process.exit(1); }
const dir = path.resolve(ROOT, target);
fs.mkdirSync(dir, { recursive: true });
for (const f of ["icon-192.png", "icon-512.png"]) {
  const src = path.join(ROOT, f);
  if (fs.existsSync(src)) { fs.copyFileSync(src, path.join(dir, f)); console.log("staged", f); }
  else console.log("skip (missing)", f);
}
// write a neutral PWA manifest into the packaged app (don't touch the source
// manifest, which belongs to the owner's own live deployment)
const mSrc = path.join(ROOT, "manifest.webmanifest");
if (fs.existsSync(mSrc)) {
  let m = {};
  try { m = JSON.parse(fs.readFileSync(mSrc, "utf8")); } catch (e) {}
  m.name = "Strength Portal";
  m.short_name = "Strength Portal";
  fs.writeFileSync(path.join(dir, "manifest.webmanifest"), JSON.stringify(m, null, 1));
  console.log("staged manifest.webmanifest (neutralised)");
}
