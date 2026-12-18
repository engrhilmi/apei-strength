#!/usr/bin/env node
/* Build a shareable, trial-locked, view-only demo of the APEIs Strength Portal
 * from the single-file source index.html — no hand-editing of the big file.
 *
 *   node build/make-demo.js --dataset=multi --days=30 --out=dist/demo-multi/index.html
 *   node build/make-demo.js --dataset=single --days=30 --out=dist/demo-single/index.html
 *
 * What it does:
 *   - blanks the live Firebase apiKey  -> app runs in its built-in DEMO mode
 *     (all data stays in the browser; never touches the real database)
 *   - replaces the real SEED figures with invented sample data
 *   - injects a trial lock: a hard baked-in expiry date PLUS an optional
 *     online kill-switch the owner controls (licenseProject below)
 *   - makes the copy view-only (every screen opens; saving is blocked)
 *   - adds a "DEMO - sample data" ribbon
 */
const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const args = Object.fromEntries(process.argv.slice(2).map(a => {
  const m = a.replace(/^--/, "").split("=");
  return [m[0], m[1] === undefined ? true : m[1]];
}));
const dataset = args.dataset || "multi";
const days = Number(args.days || 30);
const out = args.out || `dist/demo-${dataset}/index.html`;
const killUrl = args["kill-url"] && args["kill-url"] !== true ? String(args["kill-url"]) : "";
const licenseProject = args["license-project"] && args["license-project"] !== true ? String(args["license-project"]) : "";
const contact = args.contact && args.contact !== true ? String(args.contact) : "the owner of this software";

// ---- unique id + expiry -----------------------------------------------------
function rid(n = 8) {
  const c = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let s = ""; for (let i = 0; i < n; i++) s += c[Math.floor(Math.random() * c.length)];
  return s;
}
const licenseId = "DEMO-" + rid(4) + "-" + rid(4);
const expires = Date.now() + days * 864e5;

// ---- sample data generator --------------------------------------------------
function rnd(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); }
const SEC = "ABCDEFGH".split("");
// a class row: [groupLabel, className, waiting, incoming, [[section,girls,boys],...]]
function cls(grp, cl, nSec, mode, lo, hi) {
  const secs = [];
  for (let i = 0; i < nSec; i++) {
    const g = mode === "boys" ? 0 : rnd(lo, hi);
    const b = mode === "girls" ? 0 : rnd(lo, hi);
    secs.push([SEC[i], g, b]);
  }
  return [grp, cl, rnd(0, 6), rnd(0, 2), secs];
}
function mixedSchool(code, name, cap) {
  return { code, name, cap, grp: "Group A", gtype: "mixed", rows: [
    cls("Early Years", "Nursery", 3, "mixed", 10, 20),
    cls("Early Years", "Prep", 3, "mixed", 12, 22),
    cls("Primary (I-III)", "I", 3, "mixed", 14, 24),
    cls("Primary (I-III)", "II", 3, "mixed", 14, 24),
    cls("Primary (I-III)", "III", 2, "mixed", 14, 24),
    cls("Middle (IV-VIII)", "IV", 2, "mixed", 15, 26),
    cls("Middle (IV-VIII)", "V", 2, "mixed", 15, 26),
    cls("Middle (IV-VIII)", "VI", 2, "mixed", 15, 26),
    cls("Middle (IV-VIII)", "VII", 2, "mixed", 15, 26),
    cls("Middle (IV-VIII)", "VIII", 2, "mixed", 15, 26),
  ] };
}
function girlsSchool(code, name, cap) {
  return { code, name, cap, grp: "Group B", gtype: "girls", rows: [
    cls("Middle (IV-VIII)", "IV", 3, "girls", 24, 33),
    cls("Middle (IV-VIII)", "V", 3, "girls", 24, 33),
    cls("Middle (IV-VIII)", "VI", 3, "girls", 24, 33),
    cls("Middle (IV-VIII)", "VII", 2, "girls", 24, 33),
    cls("Secondary (IX-X)", "IX", 2, "girls", 28, 38),
    cls("Secondary (IX-X)", "X", 2, "girls", 28, 38),
  ] };
}
function boysSchool(code, name, cap) {
  return { code, name, cap, grp: "Group B", gtype: "boys", rows: [
    cls("Middle (IV-VIII)", "IV", 4, "boys", 26, 33),
    cls("Middle (IV-VIII)", "V", 4, "boys", 26, 33),
    cls("Middle (IV-VIII)", "VI", 4, "boys", 26, 33),
    cls("Secondary (IX-X)", "IX", 3, "boys", 24, 34),
    cls("Secondary (IX-X)", "X", 3, "boys", 24, 34),
  ] };
}
const DATASETS = {
  multi: [
    mixedSchool("CEDAR", "Cedar Public School", 35),
    mixedSchool("MAPLE", "Maple Grove Academy", 35),
    girlsSchool("RVRG", "Riverside Girls School", 35),
    boysSchool("HILLB", "Hilltop Boys School", 35),
  ],
  single: [
    mixedSchool("GREEN", "Greenfield School", 35),
  ],
};
const SEED = DATASETS[dataset];
if (!SEED) { console.error("Unknown dataset:", dataset); process.exit(1); }

// ---- injected trial-lock + config (runs inside the app's own script) --------
const trialBlock = `
/* ===== APEIs shareable build: trial lock (baked-in date + online off-switch) ===== */
const SHAREBUILD = {
  type: "demo",                 // "demo" = view-only trial
  expires: ${expires},          // hard expiry (ms since epoch), baked into the file
  licenseId: ${JSON.stringify(licenseId)},
  // --- Online off-switch (optional; leave both blank to use the baked-in date only) ---
  // EASIEST: host a small JSON file anywhere you control (a static host, GitHub Pages,
  // your website) and put its URL here. Use the Licence Manager tool to produce it:
  //   { "revoked": ["${licenseId}"], "expires": { "${licenseId}": 1737849600000 } }
  // List a copy's id under "revoked" to kill it, or give it an earlier "expires".
  killUrl: ${JSON.stringify(killUrl)},
  // ALTERNATIVE: a separate Firebase project id holding licenses/<id> {active,expires}.
  licenseProject: ${JSON.stringify(licenseProject)},
  contact: ${JSON.stringify(contact)}
};
function lockScreen(){
  if(document.getElementById("apeisLock")) return;
  var d=document.createElement("div"); d.id="apeisLock";
  d.style.cssText="position:fixed;inset:0;z-index:2147483647;background:#0b1f4b;color:#fff;font-family:system-ui,Segoe UI,Arial;display:flex;align-items:center;justify-content:center;text-align:center";
  d.innerHTML='<div style="max-width:470px;padding:32px"><div style="font-size:42px">\\uD83D\\uDD12</div>'
    +'<h1 style="font-weight:800;margin:14px 0 6px;font-size:24px">Trial ended</h1>'
    +'<p style="opacity:.85;line-height:1.55">This evaluation copy of the APEIs Strength Portal has expired. '
    +'To continue, please contact '+(SHAREBUILD.contact||"the owner")+' for a licensed copy.</p>'
    +'<p style="opacity:.5;font-size:12px;margin-top:22px">Ref: '+SHAREBUILD.licenseId+'</p></div>';
  (document.body||document.documentElement).appendChild(d);
}
const TRIAL = (function(){
  var K="apeis_trial_"+SHAREBUILD.licenseId, api={dead:false};
  function read(){ try{ return JSON.parse(localStorage.getItem(K))||{}; }catch(e){ return {}; } }
  function write(o){ try{ localStorage.setItem(K, JSON.stringify(o)); }catch(e){} }
  var now=Date.now(), st=read();
  if(st.seen && now < st.seen - 36e5) api.dead=true;      // clock turned back > 1h
  if(now > SHAREBUILD.expires) api.dead=true;                  // past the baked-in date
  if(st.revoked) api.dead=true;                           // killed earlier, cached
  st.seen = Math.max(now, st.seen||0); write(st);
  function killNow(){ var s=read(); s.revoked=true; write(s); api.dead=true; lockScreen(); }
  api.check = async function(){
    try{
      if(SHAREBUILD.killUrl){                               // simple hosted JSON kill-list
        var sep=SHAREBUILD.killUrl.indexOf("?")<0?"?":"&";
        var r=await fetch(SHAREBUILD.killUrl+sep+"t="+Date.now(),{cache:"no-store"}); if(!r.ok) return;
        var j=(await r.json())||{};
        var rev=(j.revoked||[]).indexOf(SHAREBUILD.licenseId)>=0;
        var exp=j.expires&&j.expires[SHAREBUILD.licenseId];
        if(rev || (exp && Date.now()>+exp)) killNow();
        return;
      }
      if(SHAREBUILD.licenseProject){                        // Firebase alternative
        var url="https://firestore.googleapis.com/v1/projects/"+SHAREBUILD.licenseProject
          +"/databases/(default)/documents/licenses/"+encodeURIComponent(SHAREBUILD.licenseId);
        var r2=await fetch(url,{cache:"no-store"}); if(!r2.ok) return;
        var f=((await r2.json())||{}).fields||{};
        var active = f.active ? f.active.booleanValue!==false : true;
        var e2 = f.expires && f.expires.integerValue ? +f.expires.integerValue : null;
        if(active===false || (e2 && Date.now()>e2)) killNow();
      }
    }catch(e){}
  };
  return api;
})();
`;

// ---- view-only + ribbon (injected just before "const Fire = {") -------------
const viewOnlyBlock = `
/* ===== APEIs shareable build: view-only + demo ribbon ===== */
if(typeof SHAREBUILD!=="undefined" && SHAREBUILD.type==="demo"){
  Local.apply = async function(){ try{ (typeof toast==="function")&&toast("Demo \\u2014 view only. Changes are not saved."); }catch(e){} };
  addEventListener("DOMContentLoaded", function(){
    try{
      if(TRIAL.dead){ lockScreen(); return; }
      var b=document.createElement("div");
      b.textContent="DEMO \\u00B7 sample data \\u00B7 evaluation copy";
      b.style.cssText="position:fixed;left:8px;bottom:8px;z-index:99999;background:#b00020;color:#fff;font:600 11px system-ui,Arial;padding:4px 9px;border-radius:6px;opacity:.92;pointer-events:none";
      (document.body||document.documentElement).appendChild(b);
    }catch(e){}
  });
}
`;

// ---- apply the transforms ---------------------------------------------------
let html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
function must(find, replace, label) {
  if (html.indexOf(find) < 0) { console.error("ANCHOR NOT FOUND:", label); process.exit(1); }
  html = html.replace(find, replace);
}

// 1) cut the live database off (forces built-in DEMO mode)
must('apiKey: "AIzaSyC4o7bCsrmeZG8Hi20i3GQ0WDMXMR8Nmvc",', 'apiKey: "",', "apiKey");

// 2) trial lock + SHAREBUILD config, right after the DEMO flag
must('const DEMO = !FIREBASE_CONFIG.apiKey || FIREBASE_CONFIG.apiKey.startsWith("PASTE");',
     'const DEMO = !FIREBASE_CONFIG.apiKey || FIREBASE_CONFIG.apiKey.startsWith("PASTE");\n' + trialBlock,
     "DEMO flag");

// 3) sample data (SEED lives on one physical line)
html = html.split("\n").map(line =>
  line.startsWith("const SEED = [") ? "const SEED = " + JSON.stringify(SEED) + ";" : line
).join("\n");
if (html.indexOf("Cedar Public School") < 0 && html.indexOf("Greenfield School") < 0) {
  console.error("SEED replacement failed"); process.exit(1);
}

// 4) view-only + ribbon, just before the Fire object
must("const Fire = {", viewOnlyBlock + "\nconst Fire = {", "Fire object");

// 5) gate the app start on the trial lock
must("DB.start().catch(",
     "(TRIAL.dead?Promise.resolve(lockScreen()):(TRIAL.check(),DB.start())).catch(",
     "DB.start");

// ---- write ------------------------------------------------------------------
const outPath = path.join(ROOT, out);
fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, html);
console.log("Built:", out);
console.log("  dataset   :", dataset, "(" + SEED.length + " school" + (SEED.length > 1 ? "s" : "") + ")");
console.log("  licenseId :", licenseId);
console.log("  expires   :", new Date(expires).toISOString().slice(0, 10), "(" + days + " days)");
console.log("  size      :", (html.length / 1048576).toFixed(2), "MB");
