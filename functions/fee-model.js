"use strict";
const {billRefs}=require("./bill-reference");
// Extracted and parameterized from the portal's v6.3 bill calculations; do not change independently.
function feeModel(settings,schools,context){
const ST=()=>settings,S={schools,bl:{d:context}},norm=s=>String(s??"").toLowerCase().replace(/[^a-z0-9]/g,"");
const canonCat = c => { const a=ST().catAlias||{}; let x=c, n=0; while(x && a[x] && n++<5) x=a[x]; return x; };
const LVL_ALIAS = { pg:"EYS-I", playgroup:"EYS-I", nur:"EYS-II", nursery:"EYS-II", kg:"Pre-I", eysiii:"Pre-I", eys3:"Pre-I", eys1:"EYS-I", eys2:"EYS-II", igi:"IG-1" };
function lvlOf(c){ if(c.lvl) return c.lvl; let b=String(c.cl).replace(/\s*\(.*$/,"").trim().split(/\s+/)[0]; if(/^pre-?(1|i)$/i.test(b)) b="Pre-I"; return LVL_ALIAS[norm(b)] || b; }
const FEE_DEF = {title:"Revision @ 5% wef 1 Sep 2025",T:{
  APSACS:{bands:[{n:"PG – Prep",l:["EYS-I","EYS-II","Pre-I"]},{n:"I – V",l:["I","II","III","IV","V"]},{n:"VI – VIII",l:["VI","VII","VIII"]},{n:"IX – X",l:["IX","X"]},{n:"XI – XII",l:["XI","XII"]}],
   r:{O:[[2275,1205,0],[1990,1290,0],[1990,1290,0],[1990,1290,0],[2842,1358,0]],J:[[1210,1000,0],[1140,990,0],[1203,927,0],[1498,992,0],[1644,1136,0]],N:[[1140,990,0],[1065,925,0],[1061,929,0],[1350,990,0],[1565,1075,0]],C:[[7885,1715,0],[8253,1427,0],[7602,1988,0],[7825,1855,0],[8957,2133,0]]}},
  APSIS:{bands:[{n:"Pre (EYS-I to KG)",l:["EYS-I","EYS-II","Pre-I"]},{n:"Jnr (I to III)",l:["I","II","III"]},{n:"Middle (IV to VIII)",l:["IV","V","VI","VII","VIII"]},{n:"O Level (I to III)",l:["IG-1","O-II","O-III"]},{n:"A Level",l:["AS","A-II"]}],
   r:{O:[[9180,3060,1000],[9765,3265,0],[10427,3473,0],[12432,4148,0],[21147,7043,0]],J:[[6122,2048,1000],[6520,2170,0],[6950,2320,0],[8295,2765,0],[14095,4705,0]],N:[[6122,2048,1000],[6520,2170,0],[6950,2320,0],[8295,2765,0],[14095,4705,0]],C:[[12245,4085,1000],[13033,4347,0],[13900,4630,0],[16580,5520,0],[28193,9398,0]]}}},
  adm:{APSACS:{O:14500,J:10500,N:8500,C:50000},APSIS:{O:43750,J:29500,N:29500,C:60000}}};
const feeSys = () => ST().fee?.sys || FEE_DEF;
/* a first guess from the name of the category; what is not certain stays blank for the Super Admin to decide */
const feeGuess = c => /shaheed|teaching|\badm\b|youth|fata|concession|free|retd/i.test(c)?"":/offr|officer/i.test(c)?"O":/\bjco/i.test(c)?"J":/\bnco|sldr|soldier|\bor\b/i.test(c)?"N":/^civ/i.test(c)?"C":"";
function feeMap(){ const m=ST().fee?.cmap; if(!m) return {}; const o={}; for(const [k,v] of Object.entries(m)) o[canonCat(k)]=v; return o; }
function feeLine(r){ const T=feeSys().T[S.schools[r.school]?.grp||"APSACS"], k=feeMap()[canonCat(r.cat)]; if(k==="F") return {t:0,m:0,a:0,total:0,k}; if(!T||!k) return null; const i=T.bands.findIndex(b=>b.l.includes(lvlOf({cl:r.cl}))), x=T.r[k]?.[i]; return x?{t:x[0],m:x[1],a:x[2]||0,total:x[0]+x[1]+(x[2]||0),k,band:T.bands[i].n}:null; }
const BL_DEF = {heads:[["sec","Security Refundable",1,"sec"],["adm","Admission Fee",1,"adm"],["reg","Registration Fee",1,"reg"],["trf","APS Transfer Fee",1,""],["adf","Annual Dev Fund Fee",1,"adf"],["tui","Tuition Fee",1,"t"],["sib","Sibling Discount",-1,""],["misc","% Misc Fee (Allied, Utility)",1,"ma"],["idc","ID Card Charges",1,""],["arvo","Rec Fee / ARVO",1,""],["reb","Rebate",-1,""],["sch","Scholarship",-1,""],["fine","Fine / ID Card Charges",1,""],["arf","Arrears Revised Fee",1,""],["dis","Discount",-1,""]].map(([id,l,s,src])=>({id,l,s,src})),
  bank:"Collection to be made through Cash Management Solution Module. Fee can be deposited at any branch of NBP across Pakistan.",
  instr:"% Misc fee incl Gen, Exam, Library, Sport, Cptr, Sci, Photo state fund, Utility bills etc.\nFee must be paid within due date.\nThere will be fine of late submission Rs. 10/- per day.\nRs. 50/- will be charged for duplicate challan.",
  pay:"Log in to Mobile App of any Bank\nSelect 1-Bill Option\nEnter the Online Consumer Number\nThe Student details would be fetched automatically.\nReview the details and Payment amount and Select Pay now.\nDone.",
  dIss:1, dDue:15, dVal:0, dup:50, cms:"{MM}{YY}{NO}", sch:{}, split:{APSIS:{C:{sec:25000,reg:15000,adf:5000}}}, logos:[]};
const blCfg = () => { const b=ST().bill||{}; return {...BL_DEF,...b,heads:b.heads?.length?b.heads:BL_DEF.heads,split:b.split||BL_DEF.split}; };
function chgHits(c,r,ym,isNew){ if(c.st&&c.st!=="ok") return false; if(c.from>ym||(c.to&&c.to<ym)) return false; if(c.school!=="ALL"&&c.school!==r.school) return false; if(c.ids?.length) return c.ids.includes(r.id);
  if(c.cls?.length&&!c.cls.includes(r.cl)) return false; if(c.sec&&c.sec!==r.sec) return false; if(c.cats?.length&&!c.cats.includes(canonCat(r.cat))) return false; return !c.nw||isNew; }
function blMake(r,ym,o={}){ const C=blCfg(), X=S.bl.d||{chg:[],isNew:new Set(),no:{}}, fl=feeLine(r), nw=X.isNew.has(r.id), g=S.schools[r.school]?.grp||"APSACS", V={}, ex=[], prob=[];
  if(!fl) prob.push(feeMap()[canonCat(r.cat)]?"no fee for class "+r.cl:r.cat?"category has no fee set":"no category");
  const k=fl?.k, at=k&&k!=="F"&&nw?Number(feeSys().adm[g]?.[k])||0:0, sp=C.split[g]?.[k]||{}, q=x=>at?Number(sp[x])||0:0, base={t:fl?.t||0,m:fl?.m||0,a:fl?.a||0,ma:(fl?.m||0)+(fl?.a||0),sec:q("sec"),reg:q("reg"),adf:q("adf"),adm:at-q("sec")-q("reg")-q("adf")};
  for(const x of C.heads) V[x.id]=base[x.src]||0; const H=Object.fromEntries(C.heads.map(x=>[x.id,x])), sets=[];
  for(const c of X.chg.filter(c=>chgHits(c,r,ym,nw))){ if(c.mode==="set"){ sets.push(c); continue; } const a=c.mode==="pct"?Math.round(base.t*c.amt/100):Number(c.amt)||0; if(c.hd&&H[c.hd]) V[c.hd]+=a; else { const y=ex.find(z=>z.l===c.n&&z.s===(c.s||1)); if(y) y.v+=a; else ex.push({l:c.n,s:c.s||1,v:a}); } }
  for(const c of sets){ if(c.hd&&H[c.hd]) V[c.hd]=Number(c.amt)||0; else { const y=ex.find(z=>z.l===c.n); if(y) y.v=Number(c.amt)||0; else ex.push({l:c.n,s:c.s||1,v:Number(c.amt)||0}); } }
  if(o.dup&&C.dup) ex.push({l:"Duplicate challan",s:1,v:Number(C.dup)});
  const L=[...C.heads.map(x=>({h:x.id,k:x.l,v:x.s*V[x.id]})),...ex.map(x=>({h:"",k:x.l,v:x.s*x.v}))], t=L.reduce((a,x)=>a+x.v,0), a=o.arr?Number(o.arr.rows?.[r.id]?.amt)||0:0;
  if(t<0) prob.push("deductions are more than the fee");
  return {id:r.id,n:r.name||"",f:r.father||"",adm:r.admNo||"",cl:r.cl,sec:r.sec,cat:r.cat||"",no:X.no[r.id]||"",nw,L,t,a,g:t+a,rm:nw?"New Admsn":"",prob}; }
const blFreeze = b => ({n:b.n,f:b.f,adm:b.adm,cat:b.cat,no:b.no,nw:!!b.nw,L:b.L,t:b.t,a:b.a,g:b.g,rm:b.rm||""});

return {bill:(r,ym,options)=>{const b=blMake(r,ym,options);return {...blFreeze(b),refs:billRefs(blCfg(),schools[r.school],r.school,ym,b.no),prob:b.prob};},layout:blCfg()};
}
module.exports={feeModel};
