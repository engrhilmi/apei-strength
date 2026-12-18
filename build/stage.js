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
for (const f of ["icon-192.png", "icon-512.png", "manifest.webmanifest"]) {
  const src = path.join(ROOT, f);
  if (fs.existsSync(src)) { fs.copyFileSync(src, path.join(dir, f)); console.log("staged", f); }
  else console.log("skip (missing)", f);
}
