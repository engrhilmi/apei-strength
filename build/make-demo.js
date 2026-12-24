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
const neutralize = require("./neutralize");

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
const appVersion = args["app-version"] && args["app-version"] !== true ? String(args["app-version"]) : "0";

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

// ---- civilian people + sample students (neutral, no army references) ---------
const FIRST = ["Ayesha","Bilal","Hira","Imran","Sana","Omar","Nadia","Kamran","Zara","Faisal","Mahnoor","Usman","Rabia","Danish","Noor","Hassan","Areeba","Talha","Mariam","Ahsan","Saba","Fahad","Iqra","Waleed","Komal","Adnan","Laiba","Yasir","Hina","Bilawal","Sara","Haris","Amna","Zain","Maha","Ali"];
const LAST = ["Khan","Ahmed","Malik","Sheikh","Qureshi","Siddiqui","Hussain","Raza","Farooq","Iqbal","Javed","Aslam","Nawaz","Rashid","Mahmood","Akhtar","Bhatti","Chaudhry","Saeed","Ansari"];
let _n = 3; const person = () => FIRST[(_n++) % FIRST.length] + " " + LAST[(_n * 5) % LAST.length];

const codes = SEED.map(s => s.code);
// staff accounts — Super Admin, Head Office, a read-only Director, one clerk per
// school, plus a principal and a class teacher for the first school.
const USERS = [
  ["sa", "Super Admin (you)", "superadmin", "ALL"],
  ["hq", "Head Office", "hq", "ALL"],
  ["dir", "Director (read-only)", "viewer", "ALL"],
  ["pr-" + codes[0].toLowerCase(), person(), "principal", codes[0]],
];
SEED.forEach(s => USERS.push(["c-" + s.code.toLowerCase(), person(), "clerk", s.code]));

const firstCls = SEED[0].rows[0];            // [grp, cl, w, inc, [[sec,g,b],...]]
const TEACHER = { uid: "t-" + codes[0].toLowerCase(), name: person(), role: "teacher",
  school: codes[0], tcl: firstCls[1], tsec: firstCls[4][0][0], wing: firstCls[0], appt: "Class Teacher" };

// a few students per section, so demo users can open real-looking lists
const STUDENTS = [];
let adm = 1000;
for (const s of SEED) {
  for (const [, cl, , , secs] of s.rows) {
    for (const [sec, g, b] of secs) {
      for (let i = 0; i < 3; i++) {
        const girl = g > 0 && (b === 0 || i % 2 === 0);
        if (girl ? g === 0 : b === 0) continue;
        adm++;
        const mo = String(rnd(1, 12)).padStart(2, "0"), da = String(rnd(1, 28)).padStart(2, "0");
        STUDENTS.push({
          id: "stu-" + s.code + "-" + adm, school: s.code, admNo: "A" + adm,
          name: person(), father: FIRST[rnd(0, FIRST.length - 1)] + " " + LAST[rnd(0, LAST.length - 1)],
          mother: FIRST[rnd(0, FIRST.length - 1)] + " " + LAST[rnd(0, LAST.length - 1)],
          cl, sec, gender: girl ? "g" : "b", status: "On roll", cat: "",
          dob: (2010 + rnd(0, 9)) + "-" + mo + "-" + da,
          contact: "03" + rnd(0, 4) + String(rnd(0, 9999999)).padStart(7, "0"),
          address: rnd(1, 200) + " " + ["Garden Road", "Park Street", "Mall Road", "Civil Lines", "Model Town"][rnd(0, 4)],
          admDate: (2020 + rnd(0, 5)) + "-" + mo + "-" + da,
        });
      }
    }
  }
}

// Synthetic former records and one suspension per campus. Off-roll examples do not
// alter the seeded current strength; suspension leaves the existing pupil on roll.
const DISCIPLINE={},SLC={};
const today=new Date().toISOString().slice(0,10);
for(const sc of SEED){const sample=STUDENTS.find(r=>r.school===sc.code);if(!sample)continue;
  DISCIPLINE[sample.id]={studentId:sample.id,school:sc.code,events:[{id:"demo-susp-"+sc.code,kind:"suspend",date:today,reason:"Sample disciplinary record",plannedReturn:"",byName:"Demo Head Office"}]};
  for(const status of ["Left","Passed out","Expelled","Transferred out"]){const id="former-"+sc.code+"-"+(++adm),r={...sample,id,admNo:"A"+adm,name:person(),status,leftDate:today,leftReason:status==="Transferred out"?"Historical transfer — destination not verified":"Sample "+status.toLowerCase()+" record"};STUDENTS.push(r);
    if(status==="Left"){const cid="demo-slc-"+sc.code;SLC[cid]={id:cid,number:"DEMO-SLC/"+sc.code+"/"+today.slice(0,4)+"/00001",school:sc.code,schoolName:sc.name||sc.code,studentId:id,name:r.name,father:r.father,adm:r.admNo,cl:r.cl,sec:r.sec,admDate:r.admDate,leftDate:today,status,issuedDate:today,issuedByName:"Demo Head Office"};}
  }
}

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
  contact: ${JSON.stringify(contact)},
  // this build's version; compared against "latest" in the killUrl JSON to offer updates
  appVersion: ${JSON.stringify(appVersion)}
};
function lockScreen(){
  if(document.getElementById("spLock")) return;
  var d=document.createElement("div"); d.id="spLock";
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

// ---- "update available" banner: checks the killUrl JSON for {latest,url} -----
const updateBlock = `
/* ===== shareable build: offer an update when a newer version is published ===== */
(function(){
  if(typeof SHAREBUILD==="undefined") return;
  var U=SHAREBUILD.killUrl, VER=SHAREBUILD.appVersion||"0";
  if(!U) return;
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

// ---- apply the transforms ---------------------------------------------------
let html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
function must(find, replace, label) {
  if (html.indexOf(find) < 0) { console.error("ANCHOR NOT FOUND:", label); process.exit(1); }
  html = html.replace(find, replace);
}

// 1) cut the live database off entirely (forces DEMO mode; strips the owner's
//    real project identifiers, not just the key)
const fbBlock = html.match(/const FIREBASE_CONFIG = \{[\s\S]*?\n\};/);
if (!fbBlock) { console.error("FIREBASE_CONFIG block not found"); process.exit(1); }
html = html.replace(fbBlock[0],
  'const FIREBASE_CONFIG = { apiKey: "", authDomain: "", projectId: "", storageBucket: "", messagingSenderId: "", appId: "" };');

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

// 3c) replace the seeded staff (civilian names, matching the new schools)
if (!/const U = \[\[.*?\]\];/s.test(html)) { console.error("seed users (U) not found"); process.exit(1); }
html = html.replace(/const U = \[\[.*?\]\];/s, "const U = " + JSON.stringify(USERS) + ";");
if (!/st\.users\["t-jm"\]=\{[^;]*\};/.test(html)) { console.error("seed teacher not found"); process.exit(1); }
html = html.replace(/st\.users\["t-jm"\]=\{[^;]*\};/,
  "const _T=" + JSON.stringify(TEACHER) + "; st.users[_T.uid]=Object.assign({email:_T.uid+'@'+LOGIN_DOMAIN,active:true},_T);");

// 3d) seed sample students (and their compact index) inside seed()
const schoolLoop = "for (const sc of buildSeed()){ const w=sc._w; delete sc._w; st.schools[sc.code]=sc; st.strength[sc.code]={d:{},w,c:{}}; }";
must(schoolLoop,
  schoolLoop + "\n    const _STU = " + JSON.stringify(STUDENTS) + ";\n" +
  "    for(const r of _STU){ st.students[r.id]=r; (st.stuIdx[r.school] ||= {i:{}}); st.stuIdx[r.school].i[r.id]=idxArr(r); }\n    st.opsDiscipline="+JSON.stringify(DISCIPLINE)+"; st.opsSLC="+JSON.stringify(SLC)+";",
  "schools loop (student seed)");

// 4) view-only + ribbon, just before the Fire object
must("const Fire = {", viewOnlyBlock + updateBlock + "\nconst Fire = {", "Fire object");

// 5) gate the app start on the trial lock
must("DB.start().catch(",
     "(TRIAL.dead?Promise.resolve(lockScreen()):(TRIAL.check(),DB.start())).catch(",
     "DB.start");

// 6) strip every remaining army reference (org, ranks, streams, field labels)
html = neutralize(html, { org: "Sample Education Group" });

// ---- write ------------------------------------------------------------------
const outPath = path.join(ROOT, out);
fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, html);
console.log("Built:", out);
console.log("  dataset   :", dataset, "(" + SEED.length + " school" + (SEED.length > 1 ? "s" : "") + ")");
console.log("  licenseId :", licenseId);
console.log("  expires   :", new Date(expires).toISOString().slice(0, 10), "(" + days + " days)");
console.log("  size      :", (html.length / 1048576).toFixed(2), "MB");
