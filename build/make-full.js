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
// optional licence-key gate: when a secret is given, the copy asks for a key
// before it will run. Keys are produced by build/licence-manager.html using the
// SAME secret. Leave blank to ship an un-gated copy (possession = licence).
const licenseSecret = (args["license-secret"] && args["license-secret"] !== true) ? String(args["license-secret"]) : "";
// optional online kill-switch URL (hosted licenses.json) — lets you deactivate
// or expire an already-activated copy remotely.
const killUrl = (args["kill-url"] && args["kill-url"] !== true) ? String(args["kill-url"]) : "";
const contact = (args.contact && args.contact !== true) ? String(args.contact) : owner;
// this build's version; compared against "latest" in the killUrl JSON to offer updates
const appVersion = (args["app-version"] && args["app-version"] !== true) ? String(args["app-version"]) : "0";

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

// 3b) the built-in local-store seed (const U + a sample teacher) is never used
//     when live, but it still carries army ranks and the owner's real school
//     codes in the file — replace it with harmless generic placeholders.
if (!/const U = \[\[.*?\]\];/s.test(html)) { console.error("seed users (U) not found"); process.exit(1); }
html = html.replace(/const U = \[\[.*?\]\];/s, 'const U = [["sa","Super Admin","superadmin","ALL"]];');
if (!/st\.users\["t-jm"\]=\{[^;]*\};/.test(html)) { console.error("seed teacher not found"); process.exit(1); }
html = html.replace(/st\.users\["t-jm"\]=\{[^;]*\};/,
  'st.users["t1"]={ uid:"t1", name:"Teacher", role:"teacher", school:"", appt:"Class Teacher", email:"t1@"+LOGIN_DOMAIN, active:true };');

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

// 4b) licence-key activation gate (only when a secret is baked in)
const licBlock = !licenseSecret ? "" : `
/* ===== paid build: licence-key activation ===== */
const __LIC_SECRET = ${JSON.stringify(licenseSecret)};
const __LIC_KILL   = ${JSON.stringify(killUrl)};
const __LIC_WHO    = ${JSON.stringify(contact)};
async function __licHmac(secret,msg){
  var enc=new TextEncoder();
  var k=await crypto.subtle.importKey("raw",enc.encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
  var s=await crypto.subtle.sign("HMAC",k,enc.encode(msg));
  return [].map.call(new Uint8Array(s),function(b){return ("0"+b.toString(16)).slice(-2);}).join("");
}
async function licVerify(key){
  var p=String(key||"").trim().toUpperCase().split("-");
  if(p.length!==4 || p[0]!=="SP") return null;
  var id=p[1], expc=p[2], sig=p[3];
  var full=await __licHmac(__LIC_SECRET, id+"|"+expc);
  if(full.slice(0,8).toUpperCase()!==sig) return null;
  var exp = expc==="0" ? 0 : parseInt(expc,36)*864e5;
  return { id:id, exp:exp, expired: !!(exp && Date.now()>exp) };
}
function licStored(){ try{ return JSON.parse(localStorage.getItem("apeis_lic"))||null; }catch(e){ return null; } }
function licNeed(){ var s=licStored(); return !(s&&s.id) || (s.exp && Date.now()>s.exp); }
function licLock(msg){
  var w=document.getElementById("app")||document.body;
  w.innerHTML='<div style="position:fixed;inset:0;background:#0b1f4b;color:#fff;font-family:system-ui,Segoe UI,Arial;display:flex;align-items:center;justify-content:center;text-align:center">'
    +'<div style="max-width:460px;padding:32px"><div style="font-size:42px">\\uD83D\\uDD12</div>'
    +'<h1 style="font-weight:800;margin:14px 0 6px;font-size:22px">Licence required</h1>'
    +'<p style="opacity:.85;line-height:1.55">'+(msg||"")+'</p>'
    +'<p style="opacity:.6;font-size:12px;margin-top:18px">Contact '+__LIC_WHO+'.</p></div></div>';
}
function activateScreen(){
  var wrap=document.getElementById("app")||document.body;
  wrap.innerHTML='<div style="max-width:520px;margin:6vh auto;font-family:system-ui,Segoe UI,Arial;color:#17203a">'
    +'<div style="background:#0b1f4b;color:#fff;padding:18px 20px;border-radius:12px 12px 0 0">'
    +'<h1 style="margin:0;font-size:20px;font-weight:800">Activate your copy</h1>'
    +'<p style="margin:6px 0 0;opacity:.85;font-size:13px">Enter the licence key you received. This is a one-time step on this device.</p></div>'
    +'<div style="background:#fff;border:1px solid #d9deea;border-top:0;border-radius:0 0 12px 12px;padding:18px 20px">'
    +'<input id="licIn" autocomplete="off" spellcheck="false" placeholder="SP-XXXXXXXX-X-XXXXXXXX" '
    +'style="width:100%;border:1px solid #d9deea;border-radius:8px;padding:12px;font:14px ui-monospace,Consolas,monospace;letter-spacing:.5px;text-transform:uppercase">'
    +'<p id="licErr" style="color:#b00020;font-size:12px;min-height:16px;margin:6px 0"></p>'
    +'<button id="licGo" style="background:#0b1f4b;color:#fff;border:0;border-radius:8px;padding:10px 18px;font:600 14px system-ui;cursor:pointer">Activate</button>'
    +'<p style="color:#6b7280;font-size:12px;margin:12px 0 0">Need a key? Contact '+__LIC_WHO+'.</p>'
    +'</div></div>';
  document.getElementById("licGo").onclick=async function(){
    var el=document.getElementById("licIn"), err=document.getElementById("licErr");
    this.disabled=true; err.textContent="Checking\\u2026";
    var v=await licVerify(el.value);
    if(!v){ err.textContent="That key is not valid."; this.disabled=false; return; }
    if(v.expired){ err.textContent="That key has expired."; this.disabled=false; return; }
    try{ localStorage.setItem("apeis_lic", JSON.stringify({id:v.id, exp:v.exp, at:Date.now()})); }catch(e){}
    location.reload();
  };
}
async function licCheckOnline(){
  if(!__LIC_KILL) return;
  try{
    var s=licStored(); if(!s||!s.id) return;
    var sep=__LIC_KILL.indexOf("?")<0?"?":"&";
    var r=await fetch(__LIC_KILL+sep+"t="+Date.now(),{cache:"no-store"}); if(!r.ok) return;
    var j=(await r.json())||{};
    var rev=(j.revoked||[]).indexOf(s.id)>=0;
    var e=j.expires&&j.expires[s.id];
    if(rev || (e && Date.now()>+e)){ try{ localStorage.removeItem("apeis_lic"); }catch(x){} licLock("This licence has been deactivated."); }
  }catch(e){}
}
`;
if (licBlock) must('const DEMO = false;', 'const DEMO = false;\n' + licBlock, "licence block after DEMO");

// 4c) "update available" banner (checks the killUrl JSON for {latest,url})
const updBlock = !killUrl ? "" : `
/* ===== paid build: offer an update when a newer version is published ===== */
(function(){
  var U=${JSON.stringify(killUrl)}, VER=${JSON.stringify(appVersion)};
  function cmp(a,b){ var A=String(a).split("."),B=String(b).split("."); for(var i=0;i<Math.max(A.length,B.length);i++){ var x=parseInt(A[i]||"0",10),y=parseInt(B[i]||"0",10); if(isNaN(x)||isNaN(y)) return String(a)===String(b)?0:(String(a)>String(b)?1:-1); if(x!==y) return x>y?1:-1; } return 0; }
  function banner(ver,link){
    if(document.getElementById("spUpd")) return;
    var d=document.createElement("div"); d.id="spUpd";
    d.style.cssText="position:fixed;left:0;right:0;bottom:0;z-index:2147483646;background:#0b1f4b;color:#fff;font:14px system-ui,Segoe UI,Arial;padding:10px 14px;display:flex;gap:12px;align-items:center;justify-content:center;flex-wrap:wrap;box-shadow:0 -2px 10px rgba(0,0,0,.25)";
    var s=document.createElement("span"); s.textContent="A newer version ("+ver+") is available.";
    var a=document.createElement("a"); a.href=link; a.target="_blank"; a.rel="noopener"; a.textContent="Download update"; a.style.cssText="background:#f5c542;color:#0b1f4b;font-weight:700;padding:6px 12px;border-radius:6px;text-decoration:none";
    var x=document.createElement("button"); x.textContent="Later"; x.style.cssText="background:transparent;color:#fff;border:1px solid rgba(255,255,255,.4);padding:6px 10px;border-radius:6px;cursor:pointer"; x.onclick=function(){ d.remove(); };
    d.appendChild(s); d.appendChild(a); d.appendChild(x); (document.body||document.documentElement).appendChild(d);
  }
  async function run(){ try{ var sep=U.indexOf("?")<0?"?":"&"; var r=await fetch(U+sep+"t="+Date.now(),{cache:"no-store"}); if(!r.ok) return; var j=(await r.json())||{}; if(j.latest && j.url && cmp(j.latest,VER)>0) banner(j.latest,j.url); }catch(e){} }
  if(document.readyState!=="loading") setTimeout(run,3000); else document.addEventListener("DOMContentLoaded",function(){ setTimeout(run,3000); });
})();
`;
if (updBlock) must('const DEMO = false;', 'const DEMO = false;\n' + updBlock, "update block after DEMO");

// 5) gate the app start: licence (if any) -> connect-your-cloud -> start
const startGate = licenseSecret
  ? "(licNeed()?Promise.resolve(activateScreen()):(licCheckOnline(),fbNeed()?Promise.resolve(connectScreen()):DB.start())).catch("
  : "(fbNeed()?Promise.resolve(connectScreen()):DB.start()).catch(";
must("DB.start().catch(", startGate, "DB.start");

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
  console.log("  licence   :", licenseSecret ? "key required (activate on first run)" + (killUrl ? " + online kill-switch" : "") : "none (possession = licence)");
  console.log("  obfuscated:", "yes");
  console.log("  size      :", (outHtml.length / 1048576).toFixed(2), "MB");
})().catch(e => { console.error(e); process.exit(1); });
