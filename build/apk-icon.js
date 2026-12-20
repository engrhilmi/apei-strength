#!/usr/bin/env node
/* Produce a full-bleed 1024x1024 PNG for @capacitor/assets to generate the
 * Android launcher icons from. Our source icons are navy rounded squares on a
 * transparent corner; Android rounds/masks the icon itself, so we flatten the
 * transparent corners onto the navy tile to get a clean full-bleed icon.
 *
 *   node build/apk-icon.js <sourcePng> <outPng>
 */
const Jimp = require("jimp");
const src = process.argv[2];
const out = process.argv[3] || "icon.png";
if (!src) { console.error("usage: node build/apk-icon.js <sourcePng> <outPng>"); process.exit(1); }

(async () => {
  const NAVY = 0x0b1f4bff; // #0b1f4b, matches the app theme
  const bg = new Jimp(1024, 1024, NAVY);
  let img;
  try { img = await Jimp.read(src); }
  catch (e) {
    console.error("could not read", src, "- using the neutral default:", e.message);
    img = await Jimp.read(require("path").resolve(__dirname, "assets", "icon-neutral.png"));
  }
  img.cover(1024, 1024);       // scale the artwork to fill the tile
  bg.composite(img, 0, 0);      // transparent corners become navy -> full bleed
  await bg.writeAsync(out);
  console.log("wrote", out);
})().catch(e => { console.error(e); process.exit(1); });
