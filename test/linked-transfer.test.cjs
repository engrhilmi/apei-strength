/* Regression tests using the actual single-file application's functions in an
 * isolated VM with synthetic school records and a guarded in-memory DB.
 * No network, real records, or browser required. Firestore emulator tests separate. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const html = fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
function section(start,end){ const i=html.indexOf(start), j=html.indexOf(end,i+start.length); assert(i>=0&&j>i,`anchor missing: ${start}`); return html.slice(i,j); }
const source=[
  section('function opsNew(){','const DEL ='),
  section('function effects(tx){','function consolidate('),
  section('function txToOps(ops, tx){','function voidToOps('),
  section('function buildTxOps(ops, tx){','async function saveEntry('),
  section('const canTfr =','function tfrFormHtml('),
  section('function tfrTableHtml(){','function tfrModels('),
  section('async function apprDecide(','/* ---------- the Approvals page ---------- */'),
  section('function apprNew(','async function apprSend('),
  section('function overCap(','async function savePresets('),
  'const FORMS=({'+section('  acceptTfr: async f =>','  log: () =>')+'});',
  'const ACT=({'+section('  rejectTfr: el =>','  admitDlg: el =>')+'});',
  'Object.assign(globalThis,{opsNew,checkOpsGuard,startParentTransferOps,tfrCanAdmit,tfrCanStart,tfrTableHtml,tfrAcceptOps,apprDecide,clearParentLink,FORMS,ACT,overCap});',
].join('\n');
const norm=x=>String(x??'').toLowerCase().replace(/[^a-z0-9]/g,'');
const TS={ts:true}, DEL={del:true};
const S={schools:{},stu:{},tfrapps:[],transfers:[]};
let user, db, seq=0, toastMessages=[], inputs, mode='sheet';
const getRows=col=>Object.entries(db[col]).map(([id,v])=>({id,...v}));
const getStu=school=>getRows('students').filter(r=>r.school===school);
const key=(cl,sec,g)=>`${cl}|${sec}|${g}`;
const cur=(school,cl,sec)=>Object.fromEntries(['b','g'].map(g=>[g,mode==='bank'?getStu(school).filter(r=>r.status==='On roll'&&r.cl===cl&&r.sec===sec&&r.gender===g).length:db.strength[school].d[key(cl,sec,g)]||0]));
const idxRecord=r=>[r.admNo,r.name].join('\u001f');
const sync=()=>{ S.tfrapps=getRows('tfrapps'); S.transfers=getRows('transfers'); for(const school of Object.keys(S.schools)) S.stu[school]={rows:getStu(school),at:Date.now()}; };
const clone=v=>JSON.parse(JSON.stringify(v));
function normalize(data){ return Object.fromEntries(Object.entries(data).filter(([,v])=>v!==DEL).map(([k,v])=>[k,v===TS?Date.now():clone(v)])); }
const DB={
  async loadStudents(code){return getStu(code)},
  async apply(ops){
    for(const g of ops.guards||[]) ctx.checkOpsGuard(g,db[g.col]?.[g.id]);
    const next=clone(db);
    for(const x of ops.set){ (next[x.col] ||= {})[x.id]=normalize(x.data); }
    for(const x of ops.upd){ const r=next[x.col]?.[x.id]; assert(r,`missing ${x.col}/${x.id}`); for(const [k,v] of Object.entries(x.data)){ if(v===DEL) delete r[k]; else r[k]=v===TS?Date.now():clone(v); } }
    for(const x of ops.inc){const values=next.strength[x.school][x.f||'d']; values[x.key]=(values[x.key]||0)+x.n;}
    for(const code of Object.keys(S.schools)) next.stuIdx[code]={i:Object.fromEntries(Object.entries(next.students).filter(([,r])=>r.school===code).map(([id,r])=>[id,idxRecord(r)]))};
    db=next; sync();
  },
};
const ctx=vm.createContext({S,DB,TS,DEL,IDX_SEP:'\u001f',norm,mySchool:()=>user.school==='ALL'?null:user.school,me:()=>user,role:()=>user.role,isSA:()=>user.role==='superadmin',
  newId:()=>`id${++seq}`,actDef:a=>({kind:a==='APEI_OUT'?'apei_out':'apei_in'}),KIND_D:{apei_out:-1,apei_in:1},K:key,bankMode:()=>mode==='bank',
  stuOf:school=>S.stu[school]?.rows,findStuByAdm:(school,adm)=>getStu(school).find(r=>norm(r.admNo)===norm(adm)),
  stuSnapshot:({id,school,pendTfr,status,...r})=>r,stuOpsForTx:()=>{throw Error('not an internal transfer')},sessOf:()=> '2026-27',
  isoDay:()=> '2026-12-23',effFromDate:()=>null,ensureStu:async school=>getStu(school),cur,isLocked:()=>false,LOCK_MSG:'locked',AL:a=>a,
  h:x=>String(x??''),tfrList:()=>S.tfrapps,extraFields:()=>[],L:x=>x,isoToDmy:x=>x,gTxt:x=>x,catLabel:x=>x,fmtDT:x=>x,
  tfrSts:()=>['Pending','Approved','Transferred','Regret','Withdrawn'],toast:m=>toastMessages.push(m),audit:()=>{},apprLoad:()=>{},APPR_T:{tfr:['Transfer']},
  $:id=>({value:inputs[id]||''}),closeModal:()=>{},ask:async(_title,_body,_yes,onYes)=>onYes('Return or reject reason'),secCap:(_s,z)=>z.cap||35,
});
vm.runInContext(source,ctx);
let passed=0;
function test(name,f){ f(); console.log('PASS',name); passed++; }
async function atest(name,f){ await f(); console.log('PASS',name); passed++; }
function fixture(sourceMode='sheet'){
  mode=sourceMode; seq=0; toastMessages=[];
  const classes=[{cl:'IV',secs:[{s:'A',cap:35}]}]; S.schools={A:{classes},B:{classes}};
  db={students:{s1:{school:'A',admNo:'001',name:'Test Pupil',father:'Test Parent',cl:'IV',sec:'A',gender:'b',cat:'Civilian',status:'On roll'}},
    tfrapps:{r1:{curSchool:'A',choice1:'B',admNo:'001',name:'Test Pupil',father:'Test Parent',cl:'IV',gender:'b',cat:'Civilian',status:'Approved'}},
    transfers:{},approvals:{},transactions:{},strength:{A:{d:{'IV|A|b':1},c:{'IV|Civilian':1}},B:{d:{},c:{}}},stuIdx:{A:{i:{s1:'001\u001fTest Pupil'}},B:{i:{}}}};
  user={uid:'a',name:'Source clerk',school:'A',role:'clerk'}; inputs={'#aCl':'IV','#aSec':'A','#aAdm':'997','#aDate':'2026-12-23'}; sync();
}
function roleOf(role,school='ALL'){user={uid:role+school,name:role,role,school};}
function counts(){return [cur('A','IV','A').b,cur('B','IV','A').b];}
async function start(){const ops=ctx.opsNew(); const id=ctx.startParentTransferOps(ops,S.tfrapps[0],S.stu.A.rows[0]); assert.equal(ops.inc.length,0); await DB.apply(ops); return id;}
async function allot(id){roleOf('clerk','B'); await ctx.FORMS.acceptTfr({dataset:{id}}); const a=getRows('approvals').find(r=>r.status==='pending'); assert(a); return a;}
(async()=>{
  fixture();
  test('source alone offers Verify & send; destination never offers direct/bulk admission',()=>{assert(ctx.tfrCanStart(S.tfrapps[0])); assert.match(ctx.tfrTableHtml(),/data-act="tfrStart"/); roleOf('clerk','B'); assert(!ctx.tfrCanStart(S.tfrapps[0])); assert(!ctx.tfrCanAdmit(S.tfrapps[0])); assert.doesNotMatch(ctx.tfrTableHtml(),/data-act="tfr(?:BulkAdmit|Admit)"/);});
  test('external Approved request offers single and bulk Admit to receiver; Pending does not',()=>{const t=S.tfrapps[0];t.curSchool='__other';assert(ctx.tfrCanAdmit(t));assert.match(ctx.tfrTableHtml(),/data-act="tfrBulkAdmit"/);t.status='Pending';assert.doesNotMatch(ctx.tfrTableHtml(),/data-act="tfrBulkAdmit"/);});
  test('unknown source is neither direct-admit nor linked eligible',()=>{const t={...S.tfrapps[0],curSchool:'UNKNOWN',status:'Approved'};assert(!ctx.tfrCanAdmit(t));assert(!ctx.tfrCanStart(t));});
  fixture();
  test('wrong identity or already pending student rejected',()=>{assert.throws(()=>ctx.startParentTransferOps(ctx.opsNew(),S.tfrapps[0],{...S.stu.A.rows[0],name:'Wrong'}),/match/);assert.throws(()=>ctx.startParentTransferOps(ctx.opsNew(),S.tfrapps[0],{...S.stu.A.rows[0],pendTfr:'old'}),/match/);});
  await atest('stale second start is rejected before a write',async()=>{const a=ctx.opsNew(),b=ctx.opsNew();ctx.startParentTransferOps(a,S.tfrapps[0],S.stu.A.rows[0]);ctx.startParentTransferOps(b,S.tfrapps[0],S.stu.A.rows[0]);await DB.apply(a);await assert.rejects(DB.apply(b),/changed/);assert.equal(Object.keys(db.transfers).length,1);assert.deepEqual(counts(),[1,0]);});
  for(const m of ['sheet','bank']) await atest(`${m}: verified send → allot → DQ approval produces −1/+1, linked request Transferred`,async()=>{fixture(m);const id=await start();assert.deepEqual(counts(),[1,0]);assert.equal(db.students.s1.pendTfr,id);assert.equal(db.tfrapps.r1.linkedTfrId,id);const a=await allot(id);assert.deepEqual(counts(),[1,0]);assert.equal(db.transfers[id].status,'school_accepted');roleOf('hq');await ctx.apprDecide([a],'approved','Verified');assert.deepEqual(counts(),[0,1]);assert.equal(db.tfrapps.r1.status,'Transferred');assert.equal(db.transfers[id].status,'approved');assert.equal(db.students.s1.status,'Transferred out');assert.equal(Object.keys(db.transactions).length,2);assert(Object.values(db.transactions).every(t=>t.tfrAppId==='r1'));});
  await atest('DQ return: keeps source student and parent link, allows a fresh allotment',async()=>{fixture();const id=await start();const a=await allot(id);roleOf('hq');await ctx.apprDecide([a],'returned','Correct section');assert.deepEqual(counts(),[1,0]);assert.equal(db.transfers[id].status,'sent');assert.equal(db.transfers[id].accNote,'Correct section');assert.equal(db.tfrapps.r1.linkedTfrId,id);const a2=await allot(id);assert.notEqual(a.id,a2.id);roleOf('hq');await ctx.apprDecide([a],'approved','Old decision');assert.deepEqual(counts(),[1,0]);await ctx.apprDecide([a2],'approved','Corrected');assert.deepEqual(counts(),[0,1]);});
  await atest('receiver rejects; only source restores and clears link, strength unchanged',async()=>{fixture();const id=await start();roleOf('clerk','B');await ctx.ACT.rejectTfr({dataset:{id}});assert.equal(db.transfers[id].status,'rejected');assert.equal(db.students.s1.pendTfr,id);roleOf('clerk','A');await ctx.ACT.cancelTfr({dataset:{id}});assert.equal(db.transfers[id].status,'cancelled');assert.equal(db.students.s1.pendTfr,undefined);assert.equal(db.tfrapps.r1.linkedTfrId,undefined);assert.deepEqual(counts(),[1,0]);});
  await atest('DQ rejects; source restores without count changes',async()=>{fixture('bank');const id=await start();const a=await allot(id);roleOf('hq');await ctx.apprDecide([a],'rejected','Not approved');assert.equal(db.transfers[id].status,'rejected');assert.deepEqual(counts(),[1,0]);roleOf('clerk','A');await ctx.ACT.cancelTfr({dataset:{id}});assert(!db.tfrapps.r1.linkedTfrId);assert.deepEqual(counts(),[1,0]);});
  await atest('receiver duplicate admission number blocked; linked request not admitted',async()=>{fixture();const id=await start();db.students.s2={school:'B',name:'Another Pupil',father:'Other',admNo:'997',cl:'IV',sec:'A',gender:'b',status:'On roll'};sync();roleOf('clerk','B');await ctx.FORMS.acceptTfr({dataset:{id}});assert.equal(db.transfers[id].status,'sent');assert.equal(Object.keys(db.approvals).length,0);});
  await atest('destination race guard detects a newly occupied admission number',async()=>{fixture();const id=await start();const a=await allot(id);roleOf('hq');const ops=ctx.opsNew();ctx.tfrAcceptOps(ops,S.transfers[0],a.toCl,a.toSec,a.newAdm,a.date);db.stuIdx.B.i.other='997\u001fAnother';await assert.rejects(DB.apply(ops),/already in use/);assert.deepEqual(counts(),[1,0]);});
  await atest('ordinary transfer duplicate-register fix and capacity helper remain functional',async()=>{fixture();const ops=ctx.opsNew();const id=await start();const ordinary={...db.transfers[id],id,tfrAppId:undefined};db.students.s2={school:'B',name:'Test Pupil',father:'Test Parent',admNo:'997',cl:'IV',sec:'A',gender:'b',status:'Left'};sync();roleOf('hq');ctx.tfrAcceptOps(ops,ordinary,'IV','A','997','2026-12-23');assert(ops.upd.some(x=>x.col==='students'&&x.id==='s2'&&x.data.status==='On roll'));assert(!ops.set.some(x=>x.col==='students'));assert.equal(ctx.overCap('B','IV','A'),false);db.strength.B.d['IV|A|b']=36;assert.equal(ctx.overCap('B','IV','A'),true);});
  console.log(`RESULT: ${passed} passed, 0 failed (isolated workflow regression; not a browser or Firebase emulator test).`);
})().catch(e=>{console.error(e);process.exitCode=1;});
