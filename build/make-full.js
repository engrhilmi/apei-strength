#!/usr/bin/env node
/* Build the PAID (full Super Admin) copy from the single-file source.
 *
 *   node build/make-full.js --out=dist/full/index.html
 *   node build/make-full.js --firebase=buyer-fb.json --out=dist/full-acme/index.html
 *
 * Difference from the demo build:
 *   - FULL rights (not view-only), NO trial expiry.
 *   - The owner's real data (SEED) and real Firebase key are stripped out.
 *   - Data backend is the buyer's own cloud:
 *       * if --firebase=<config.json> is given, that project is baked in
 *         (use this when YOU set up / sell them hosting), OR
 *       * otherwise the copy shows a one-time "Connect your cloud" screen where
 *         they paste their own Firebase config; it is saved on their device.
 *   - The application code is obfuscated and a copyright header is added.
 *
 * Getting a buyer's Firebase config: Firebase console -> Project settings ->
 * "Your apps" -> Web app -> the firebaseConfig object. Save it as JSON for --firebase.
 */
const fs = require("fs");
const path = require("path");
const { obfuscateHtml } = require("./obfuscate");
const neutralize = require("./neutralize");

const ROOT = path.resolve(__dirname, "..");
const args = Object.fromEntries(process.argv.slice(2).map(a => {
  const m = a.replace(/^--/, "").split("="); return [m[0], m[1] === undefined ? true : m[1]];
}));
const out = args.out || "dist/full/index.html";
const owner = (args.owner && args.owner !== true) ? String(args.owner) : "the software owner";
const year = new Date().getFullYear();

// optional baked Firebase config (the "I host it for them" path)
let baked = null;
if (args.firebase && args.firebase !== true) {
  const raw = fs.readFileSync(path.resolve(ROOT, String(args.firebase)), "utf8");
  baked = JSON.parse(raw);
  if (!baked.apiKey || !baked.projectId) { console.error("firebase config needs apiKey and projectId"); process.exit(1); }
}

let html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
function must(find, replace, label) {
  if (html.indexOf(find) < 0) { console.error("ANCHOR NOT FOUND:", label); process.exit(1); }
  html = html.replace(find, replace);
}

// 1) strip the owner's real Firebase project (whole block) + make config resolvable
const fbBlock = html.match(/const FIREBASE_CONFIG = \{[\s\S]*?\n\};/);
if (!fbBlock) { console.error("FIREBASE_CONFIG block not found"); process.exit(1); }
html = html.replace(fbBlock[0],
  'const __BAKED_FB = ' + JSON.stringify(baked) + ';\n' +
  'let FIREBASE_CONFIG = (function(){ try{ var s=JSON.parse(localStorage.getItem("apeis_fb_cfg")); if(s&&s.apiKey) return s; }catch(e){} return __BAKED_FB || {}; })();');

// 2) full copy is always live (never the built-in local demo)
must('const DEMO = !FIREBASE_CONFIG.apiKey || FIREBASE_CONFIG.apiKey.startsWith("PASTE");',
     'const DEMO = false;', "DEMO flag");

// 3) strip the owner's real seed data (unused when live, but must not ship)
html = html.split("\n").map(l => l.startsWith("const SEED = [") ? "const SEED = [];" : l).join("\n");

// 4) "Connect your cloud" screen + start gate (injected right after the DEMO flag)
const connectBlock = `
/* ===== APEIs paid build: connect-your-cloud setup ===== */
function fbNeed(){ return !FIREBASE_CONFIG || !FIREBASE_CONFIG.apiKey; }
function fbSave(cfg){ try{ localStorage.setItem("apeis_fb_cfg", JSON.stringify(cfg)); }catch(e){} location.reload(); }
function connectScreen(){
  var wrap=document.getElementById("app")||document.body;
  wrap.innerHTML='<div style="max-width:520px;margin:6vh auto;font-family:system-ui,Segoe UI,Arial;color:#17203a">'
    +'<div style="background:#0b1f4b;color:#fff;padding:18px 20px;border-radius:12px 12px 0 0">'
    +'<h1 style="margin:0;font-size:20px;font-weight:800">Connect your database</h1>'
    +'<p style="margin:6px 0 0;opacity:.85;font-size:13px">One-time setup. Paste your Firebase web config below. '
    +'Firebase console &rarr; Project settings &rarr; Your apps &rarr; Web app &rarr; firebaseConfig.</p></div>'
    +'<div style="background:#fff;border:1px solid #d9deea;border-top:0;border-radius:0 0 12px 12px;padding:18px 20px">'
    +'<textarea id="fbIn" style="width:100%;min-height:170px;border:1px solid #d9deea;border-radius:8px;padding:10px;font:12px ui-monospace,Consolas,monospace" '
    +'placeholder=\\'Paste your firebaseConfig here, e.g.  { "apiKey": "...", "authDomain": "...", "projectId": "...", "appId": "..." }\\'></textarea>'
    +'<p id="fbErr" style="color:#b00020;font-size:12px;min-height:16px;margin:6px 0"></p>'
    +'<button id="fbGo" style="background:#0b1f4b;color:#fff;border:0;border-radius:8px;padding:10px 16px;font:600 14px system-ui;cursor:pointer">Connect</button>'
    +'</div></div>';
  document.getElementById("fbGo").onclick=function(){
    var t=document.getElementById("fbIn").value.trim(), err=document.getElementById("fbErr");
    var cfg=null;
    try{ cfg=JSON.parse(t); }
    catch(e){ try{ cfg=(new Function("return ("+t.replace(/;\\s*$/,"")+")"))(); }catch(e2){ cfg=null; } }
    if(!cfg||!cfg.apiKey||!cfg.projectId){ err.textContent="That does not look like a Firebase config (needs apiKey and projectId)."; return; }
    fbSave(cfg);
  };
}
`;
must('const DEMO = false;', 'const DEMO = false;\n' + connectBlock, "connect block after DEMO");

// 5) gate the app start: no config yet -> show the connect screen instead of starting
must("DB.start().catch(",
     "(fbNeed()?Promise.resolve(connectScreen()):DB.start()).catch(",
     "DB.start");

// 6) strip every army reference (neutral/civilian product) before obfuscating
html = neutralize(html, { org: "Education Group" });

// 7) obfuscate + copyright header
const header =
  '/*! Strength Portal \\u2014 licensed copy. \\u00A9 ' + year + ' ' + owner + '. All rights reserved.\n' +
  '    Unauthorised copying, modification, distribution or reverse engineering is prohibited. */';

(async () => {
  if (html.indexOf("AIzaSyC4o7bCsrmeZG8") >= 0) { console.error("SAFETY: real Firebase key still present, aborting"); process.exit(1); }
  if (html.indexOf("APS - Jnr Mall Rd") >= 0) { console.error("SAFETY: real school data still present, aborting"); process.exit(1); }
  const outHtml = await obfuscateHtml(html, { header });
  const outPath = path.join(ROOT, out);
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, outHtml);
  console.log("Built PAID copy:", out);
  console.log("  firebase  :", baked ? "baked in (" + baked.projectId + ")" : "buyer connects their own at first run");
  console.log("  obfuscated:", "yes");
  console.log("  size      :", (outHtml.length / 1048576).toFixed(2), "MB");
})().catch(e => { console.error(e); process.exit(1); });
