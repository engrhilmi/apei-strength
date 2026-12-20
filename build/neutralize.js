#!/usr/bin/env node
/* Strip every army-specific reference from the source so the product is purely
 * civilian / neutral. Used by both the demo and the paid build.
 *
 *   const neutralize = require("./neutralize");
 *   html = neutralize(html, { org: "Sample Education Group" });
 *
 * All swaps are on string literals only — no code structure changes — so the
 * app still runs. The army category/rank machinery (sheetCatName, OLD_CAT_MAP,
 * rrDefCol, defaultCatGroups) only ever fires on army data, which no build
 * ships, so replacing those literals with neutral ones is inert at runtime.
 */
const CIV_CATS = ["General", "Sibling", "Staff Child", "Scholarship", "Management", "Alumni", "Fee Concession"];

module.exports = function neutralize(html, opts = {}) {
  const org = opts.org || "Sample Education Group";

  // literal find/replace (exact substring; safe from regex escaping)
  const lit = (from, to) => { html = html.split(from).join(to); };
  // cut a bounded block between two exact markers (inclusive) and replace it
  const cut = (start, end, to) => {
    const a = html.indexOf(start);
    if (a < 0) return;
    const b = html.indexOf(end, a);
    if (b < 0) return;
    html = html.slice(0, a) + to + html.slice(b + end.length);
  };

  // ---------- structural data literals (longest / most specific first) ----------
  lit('const RR_COLS = ["AFs","Civ","Def Paid","APEIs Teaching","APEIs Adm","FATA","COAS Youth","Army Shaheed","APS Shaheed","ISD","War Wounded","Spec Concession"];',
      'const RR_COLS = ' + JSON.stringify(CIV_CATS) + ';');

  lit('const FEE_K = [["O","Offrs"],["J","JCOs"],["N","NCO / Sldrs"],["C","Civ"]];',
      'const FEE_K = [["A","General"],["B","Sibling"],["C","Staff Child"],["D","Management"]];');

  lit('const CAT_FIX = { "war wonded":"War Wounded", "civs":"Civ", "civ":"Civ" };',
      'const CAT_FIX = { "civs":"Civilian", "civ":"Civilian" };');

  lit('const G=[["Officers",/^off/i],["JCOs",/^jco/i],["NCOs",/^nco/i],["Def Paid",/^def\\s*paid/i],["Shaheed & war wounded",/shaheed|war\\s*wound|isd/i],["APEIs staff",/^apeis/i],["Concessions",/^spec|fata|coas/i],["Civilians",/^civ/i]]',
      'const G=[["General",/^gen/i],["Sibling",/^sib/i],["Staff Child",/^staffchild/i],["Scholarship",/^schol/i],["Management",/^manage/i],["Alumni",/^alum/i],["Fee Concession",/concession/i],["Other",/^other/i]]');

  lit('dcCol:"APEIs Teaching"', 'dcCol:"Management"');

  // OLD_CAT_MAP spans two lines -> drop it (no legacy army data to migrate)
  cut("const OLD_CAT_MAP = {", '"warwounded":"War Wounded" };', "const OLD_CAT_MAP = {};");

  // rrDefCol returns army column names -> neutral classifier over RR_COLS
  cut("function rrDefCol(cat){ const s=String(cat);", '"War Wounded":/spec|concession/i.test(s)?"Spec Concession":"AFs"; }',
      'function rrDefCol(cat){ const s=String(cat).toLowerCase(); for(const c of RR_COLS){ if(s.indexOf(c.toLowerCase())>=0) return c; } return RR_COLS[0]; }');

  // sheetCatName builds army rank labels -> neutral passthrough
  cut("function sheetCatName(grp, sub){", 'return s && !g ? s : g + (s&&g&&s!==g?` ${s}`:""); }',
      'function sheetCatName(grp, sub){ const g=String(grp||"").trim(), s=String(sub??"").trim(); if(CAT_FIX[g.toLowerCase()]) return CAT_FIX[g.toLowerCase()]; return s && !g ? s : g + (s&&g&&s!==g?` ${s}`:""); }');

  // father-name flag strips military rank prefixes -> civilian titles only
  lit('Lt Col|Maj|Capt|Brig|Col|Gen|Sub|Hav|Nk|Sep|L\\/Nk|Mr|Dr|Engr', 'Mr|Mrs|Ms|Dr|Engr');

  // internal login-email domain (usernames become user@apeis.local) -> neutral
  lit('apeis\\.local', 'portal\\.local'); // regex-escaped form, e.g. /@apeis\.local$/
  lit('apeis.local', 'portal.local');

  // internal localStorage key namespace (apeis_* -> sp_*); all are self-contained
  // string literals, renamed consistently so reads and writes still match
  lit('apeis_', 'sp_');

  // ---------- visible help text / placeholders / examples ----------
  lit('Officers → JCOs → NCOs (each Army, PAF, Navy, FC, Def Paid), then retired, Shaheed family, ISD, War Wounded, APEIs staff, special, and civilian last.',
      'General, Sibling, Staff Child, Scholarship, Management, Alumni, then Fee Concession and any special categories last.');
  lit("Father's rank / category (e.g. Serving Army NCO, Civilian):", "Father's occupation (e.g. Government, Private, Self-employed):");
  lit('New category, e.g. Offrs Serving (Navy)', 'New category, e.g. Scholarship');
  lit('"Lt" → Lt, Lt Col, Lt Gen before "Altaf"', '"Al" → Ali, Altaf before "Zain"');
  lit('/* the order the clerks asked for: officers → JCOs → NCOs, each Army → PAF → Navy → FC → Def Paid, then retired, special and civilian */',
      '/* categories in the order you prefer; drag to reorder */');
  lit('in its own words (e.g. “Def Paid NCO”)', 'in its own words (e.g. “Sibling”)');
  lit('e.g. Shaheed children free; 2nd sibling 25%', 'e.g. Staff children 50%; 2nd sibling 25%');
  lit('for example retired, Shaheed family and APEIs staff', 'for example alumni, management and staff');
  lit('APEIs / Army Public Schools', 'a private school network');
  lit('Army Public Educational Institutions, Pakistan', 'a private school network');
  lit('Army Public Schools', 'private schools');

  // ---------- regex swaps (roles, authority, streams, fields, brand) ----------
  const reps = [
    // organisation / brand
    [/APEIs Peshawar Garrison/g, org],
    [/APEIs Peshawar Region/g, org],
    [/APEIs Peshawar/g, org],
    [/APEIs Strength Portal/g, "Strength Portal"],
    [/APEIs Strength/g, "Strength"],
    // role labels (specific first)
    [/HQ \/ DQ Office/g, "Head Office"],
    [/Senior \/ Viewer \(read-only\)/g, "Viewer (read-only)"],
    [/Principal \/ Section Head/g, "Principal"],
    // approving authority / designations
    [/DQ Office/g, "Head Office"],
    [/DQ entry/g, "Head Office entry"],
    [/DQ approv/g, "Head Office approv"],
    [/DQ users/g, "Head Office users"],
    [/Section Head/g, "Coordinator"],
    // streams / groups
    [/APSACS/g, "Main"],
    [/APSIS/g, "Cambridge"],
    // student father-detail fields (were military)
    [/"Father Rank \/ Appt"/g, '"Father Occupation"'],
    [/"Father Service \/ Pak No"/g, '"Father ID No"'],
    [/"Unit \/ Department"/g, '"Department / Employer"'],
    [/Unit \/ Rank/g, "Department"],
    [/MES, 161 Lt Air Def, Nk…/g, "e.g. ABC Company Ltd"],
  ];
  for (const [re, to] of reps) html = html.replace(re, to);

  // civilian student categories (replace the military rank lists wholesale)
  html = html.replace(/const DEFAULT_CATS = \[[^\]]*\];/, "const DEFAULT_CATS = " + JSON.stringify(CIV_CATS) + ";");
  html = html.replace(/const RECOMMENDED_CATS = \[[\s\S]*?\];/, "const RECOMMENDED_CATS = " + JSON.stringify(CIV_CATS) + ";");

  // any remaining capitalised brand / place token in visible text
  // (lowercase apeis_ storage keys are case-sensitive and stay untouched)
  html = html.replace(/Inter-APEIs?/g, "Inter-school");
  html = html.replace(/APEIs?/g, "").replace(/Peshawar/g, "").replace(/Garrison/g, "");

  return html;
};
module.exports.CIV_CATS = CIV_CATS;
