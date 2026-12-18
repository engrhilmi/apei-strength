#!/usr/bin/env node
/* Obfuscate the paid build: mangle + compress the one big application script so
 * the shipped HTML is unreadable and hard to copy or modify. The small QR-code
 * library script and everything outside the app script are left as-is.
 *
 *   const { obfuscateHtml } = require("./obfuscate");
 *   const out = await obfuscateHtml(html, { header: "/*! ... *\/" });
 *
 * or as a CLI:  node build/obfuscate.js in.html out.html
 *
 * Honest note: obfuscation raises the bar a lot (names gone, one unreadable line,
 * no comments) but no client-side code is uncrackable by a determined expert.
 */
const { minify } = require("terser");

// find every inline <script> without a src; pick the largest = the app
function inlineScripts(html) {
  const re = /<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g;
  const out = []; let m;
  while ((m = re.exec(html))) out.push({ start: m.index + m[0].indexOf(">") + 1, code: m[1], len: m[1].length });
  return out;
}

async function obfuscateHtml(html, opts = {}) {
  const scripts = inlineScripts(html);
  if (!scripts.length) throw new Error("no inline script found");
  const app = scripts.reduce((a, b) => (b.len > a.len ? b : a));
  const res = await minify(app.code, {
    compress: {
      passes: 2,
      drop_debugger: true,
      // keep it conservative — no "unsafe" transforms that could change behaviour
    },
    mangle: { toplevel: true },
    format: { comments: false, ascii_only: true },
  });
  if (res.error) throw res.error;
  let min = res.code;
  if (opts.header) min = opts.header.replace(/\n?$/, "\n") + min;
  // splice the minified code back where the app script body was
  return html.slice(0, app.start) + min + html.slice(app.start + app.code.length);
}

module.exports = { obfuscateHtml };

if (require.main === module) {
  const fs = require("fs");
  const [, , inPath, outPath] = process.argv;
  if (!inPath || !outPath) { console.error("usage: node build/obfuscate.js in.html out.html"); process.exit(1); }
  (async () => {
    const html = fs.readFileSync(inPath, "utf8");
    const out = await obfuscateHtml(html);
    fs.writeFileSync(outPath, out);
    console.log("obfuscated", inPath, "->", outPath,
      "(" + (html.length / 1048576).toFixed(2) + "MB ->", (out.length / 1048576).toFixed(2) + "MB)");
  })().catch(e => { console.error(e); process.exit(1); });
}
