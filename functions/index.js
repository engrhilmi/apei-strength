"use strict";
const {initializeApp}=require("firebase-admin/app");
const {getFirestore,FieldPath,FieldValue,Timestamp}=require("firebase-admin/firestore");
const {onCall,HttpsError}=require("firebase-functions/v2/https");
const {onSchedule}=require("firebase-functions/v2/scheduler");
const {onDocumentWritten}=require("firebase-functions/v2/firestore");
const {defineSecret,defineString}=require("firebase-functions/params");
const {v1}=require("@google-cloud/firestore");

const Former=require("./former-model");
const C=require("./core"),{feeModel}=require("./fee-model"),{billRefs}=require("./bill-reference");
initializeApp();const db=getFirestore();const REGION="us-central1", zone="Asia/Karachi";
const deliveryConfig=defineSecret("SP_DELIVERY_CONFIG"), portalUrl=defineString("SP_PARENT_PORTAL_URL",{default:""}), backupBucket=defineString("SP_BACKUP_BUCKET",{default:""});
const runOpts={region:REGION,timeoutSeconds:540,memory:"512MiB",maxInstances:1};
const callableOpts={region:REGION,timeoutSeconds:120,memory:"512MiB",maxInstances:10};
const col=n=>db.collection(n), ref=(n,id)=>col(n).doc(id);
const doc=async(n,id)=>{const s=await ref(n,id).get();return s.exists?{...s.data(),id:s.id}:null;};
const rows=async q=>(await q.get()).docs.map(s=>({...s.data(),id:s.id}));
const all=async n=>rows(col(n));
const eq=(n,k,v)=>rows(col(n).where(k,"==",v));
const now=()=>Date.now(), err=(code,msg)=>{throw new HttpsError(code,msg);}, assert=(b,code,msg)=>{if(!b)err(code,msg);};
const validId=s=>{assert(C.idOK(s),"invalid-argument","Invalid record identifier.");return s;};
const day=s=>{assert(C.dayOK(s)&&s<=C.localDay(),"invalid-argument","Choose a valid date up to today.");return s;};
const month=s=>{assert(C.monthOK(s)&&s<=C.localDay().slice(0,7),"invalid-argument","Choose a valid month up to the current month.");return s;};
const getOps=async()=>{const d=await doc("opsSettings","main")||{};return {...C.config(d),billStartMs:Number(d.billStartMs)||0,absenceStartDay:d.absenceStartDay||"",deliveryStartMs:Number(d.deliveryStartMs)||0,reminderStartMs:Number(d.reminderStartMs)||0};};
const appSettings=async()=>await doc("settings","app")||{};
async function staff(req){assert(req.auth,"unauthenticated","Sign in first.");const p=await doc("users",req.auth.uid);assert(C.validStaff(p),"permission-denied","This account does not have operations access.");const a=await appSettings();assert(p.role==="superadmin"||!(a.lockOn&&(Number(a.lockUntil||0)===0||a.lockUntil>now())&&(a.lockScope==="all"||p.role==="viewer")),"permission-denied","The portal is locked.");return {...p,id:req.auth.uid};}
async function schoolFor(u,s,write=false){validId(s);assert((write?C.manage:C.schoolRead)(u,s),"permission-denied","School not assigned to your account.");const school=await doc("schools",s);assert(school,"not-found","School not found.");return school;}
async function pupilFor(u,id){validId(id);const s=await doc("students",id);assert(s&&C.scoped(u,s.school,s.cl,s.sec),"permission-denied","Student is not assigned to your account.");return s;}
const writeAudit=async(u,what,detail)=>col("opsAudit").add({uid:u.id,by:u.name||u.role,school:u.school||"ALL",what,detail:String(detail).slice(0,500),atMs:now()});
const safeText=(v,n)=>String(v||"").trim().slice(0,n);
const safeContact=c=>c?{email:c.email||"",phone:c.phone||"",emailConsent:c.emailConsent===true,smsConsent:c.smsConsent===true,whatsappConsent:c.whatsappConsent===true,active:c.active===true,verified:c.verified===true,verifiedAt:c.verifiedAt||0}:null;
const viewContact=async id=>safeContact(await doc("opsContacts",id));
// Parent contact is entered and verified by the responsible school; parent email must also be Firebase-verified.
async function changeContact(u,d){const s=await pupilFor(u,d.studentId);assert(C.manage(u,s.school),"permission-denied","Only the concerned clerk, DQ or Super Admin may verify a parent.");
 if(d.revoke===true){await ref("opsContacts",s.id).set({active:false,revokedAt:now(),by:u.id},{merge:true});await writeAudit(u,"Revoke parent access",s.id);return {revoked:true};}
 const email=C.normEmail(d.email),phone=C.normPhone(d.phone);assert((!email||C.emailOK(email))&&(!d.phone||phone)&&(email||phone),"invalid-argument","Enter a valid email or an international mobile number (+92…).");assert(d.verified===true,"failed-precondition","Confirm the guardian’s identity and permission before enabling access.");
 const rec={studentId:s.id,school:s.school,email,phone,active:true,verified:true,emailConsent:!!email&&d.emailConsent===true,smsConsent:!!phone&&d.smsConsent===true,whatsappConsent:!!phone&&d.whatsappConsent===true,by:u.id,verifiedAt:now()};
 await ref("opsContacts",s.id).set(rec);await writeAudit(u,"Verify parent contact",s.id);return safeContact(rec);
}
function masked(v,channel){return channel==="email"?v.replace(/^(.{1,2}).*(@.*)$/,"$1***$2"):"***"+v.slice(-4);}
async function enqueue(event,student,kind,payload={}){const c=await doc("opsContacts",student.id);if(!c)return 0;let n=0;for(const x of C.deliveryChannels(c)){const id=C.deliveryId(event,student.id,x.channel,x.destination);try{await ref("opsDelivery",id).create({studentId:student.id,school:student.school,kind,event,channel:x.channel,destHash:C.hash(x.destination),recipient:masked(x.destination,x.channel),state:"queued",createdAt:now(),payload});n++;}catch(e){if(e.code!==6&&e.code!=="already-exists")throw e;}}return n;}
// Invoice view is a private server-only index of the existing frozen feeBill docs.
async function syncBill(sourceId,source,settings,school,previous){if(!source||!C.monthOK(source.ym)||!source.school)return 0;const layout=feeModel(settings,{[source.school]:school||{}},{chg:[],no:{},isNew:new Set()}).layout;
 const existing=previous||await eq("opsInvoices","sourceId",sourceId), by=new Map(existing.map(i=>[i.studentId,i]));const seen=new Set();let n=0;
 for(const [id,b] of Object.entries(source.b||{})){if(!C.idOK(id)||!b||!Array.isArray(b.L)||!Number.isFinite(Number(b.g)))continue;const next=C.invoiceFrom({...source,id:sourceId},b,id,school,layout);const old=by.get(id);seen.add(id);
   // Freeze the layout together with the first projection. A later change in school settings must not reissue bills.
   // A genuine source change (line items, amount or dates) gets a new revision.
   const sourceHash=C.fingerprint({bill:b,school:source.school,cl:source.cl,sec:source.sec,ym:source.ym,iss:source.iss||"",due:source.due||"",val:source.val||""});
   if(old&&!old.cancelled&&old.sourceHash===sourceHash)continue;
   if(old&&!b.refs){next.cms=old.cms||"";next.one=old.one||"";next.schoolName=old.schoolName||next.schoolName;next.refsConfirmed=false;next.legacyRefs=true;}const revision=C.hash(sourceHash,old?.revision||"first");await ref("opsInvoices",next.id).set({...next,sourceHash,revision,cancelled:false,issuedAt:Number(source.atMs)||now(),indexedAt:now(),revisedAt:now()});n++;
 }
 for(const old of existing)if(!seen.has(old.studentId)&&!old.cancelled)await ref("opsInvoices",old.id).update({cancelled:true,cancelledAt:now()});
 return n;
}
exports.spInvoiceIndex=onDocumentWritten({document:"feeBill/{id}",region:REGION,timeoutSeconds:120},async event=>{const id=event.params.id;const s=await doc("feeBill",id);const old=await eq("opsInvoices","sourceId",id);if(!s){for(const x of old)if(!x.cancelled)await ref("opsInvoices",x.id).update({cancelled:true,cancelledAt:now()});return;}const [settings,school]=await Promise.all([appSettings(),doc("schools",s.school)]);await syncBill(id,s,settings,school,old);});
async function indexForSchool(s,ym){const [settings,school,bills]=await Promise.all([appSettings(),doc("schools",s),eq("feeBill","school",s)]);let n=0;for(const b of bills.filter(x=>!ym||x.ym===ym))n+=await syncBill(b.id,b,settings,school);return n;}
async function liveInvoice(i){if(!i||i.cancelled)return false;const source=await doc("feeBill",i.sourceId),b=source?.b?.[i.studentId];return !!b&&C.fingerprint({bill:b,school:source.school,cl:source.cl,sec:source.sec,ym:source.ym,iss:source.iss||"",due:source.due||"",val:source.val||""})===i.sourceHash;}
function invoiceSafe(i){const {sourceHash,sourceId,indexedAt,revisedAt,...r}=i;return r;}
async function studentView(s,mode,financial,contacts=false){const [H,T,I,P,N,contact]=await Promise.all([eq("attHistory","stuId",s.id),eq("transactions","studentId",s.id),financial?eq("opsInvoices","studentId",s.id):[],financial?eq("feePay","stuId",s.id):[],mode==="parent"?eq("opsNotices","school",s.school):[],contacts?viewContact(s.id):null]);
 const attendance=C.distinctByDay(H.flatMap(r=>Object.values(r.cells||{})),s).map(x=>({day:x.day,school:x.school,cl:x.cl,sec:x.sec,kind:x.kind,st:x.st,amended:!!x.amended,multiple:!!x.multiple}));
 const transfers=T.filter(t=>t.status==="ok").sort((a,b)=>(b.atMs||0)-(a.atMs||0)).map(t=>({day:t.day||t.effDay||(t.at?.toDate?C.localDay(t.at.toDate()):t.atMs?C.localDay(new Date(t.atMs)):""),school:t.school,cl:t.cl||"",sec:t.sec||"",action:t.action||"",fromSchool:t.fromSchool||"",toSchool:t.toSchool||"",fromCl:t.fromCl||"",toCl:t.toCl||""}));
 const invoices=[];for(const i of I.filter(x=>!x.cancelled).sort((a,b)=>b.ym.localeCompare(a.ym))){if(!await liveInvoice(i))continue;const confirmed=await doc("opsBalances",i.id);invoices.push({...invoiceSafe(i),bankRegistered:await bankRegistered(i),balance:C.balance(i,P,confirmed)});}
 return {student:{id:s.id,name:s.name||"",admNo:s.admNo||"",school:s.school,cl:s.cl,sec:s.sec,status:s.status||""},attendance,transfers,schoolYears:(s.hist||[]).map(x=>({session:x.s,school:x.school,cl:x.cl,sec:x.sec,result:x.res||""})),invoices,payments:P.map(x=>({id:x.id,school:x.school,date:x.date,months:x.months,amount:Number(x.amount)||0,receipt:x.receipt||""})),notices:N.filter(n=>n.active===true&&(!n.cl||n.cl===s.cl)&&(!n.sec||n.sec===s.sec)).sort((a,b)=>b.atMs-a.atMs).slice(0,100).map(n=>({title:n.title,body:n.body,atMs:n.atMs,school:n.school})),contact};}
async function parentContacts(req){assert(req.auth&&req.auth.token.email_verified===true,"unauthenticated","Verify your email address and sign in again.");assert(!await doc("users",req.auth.uid),"permission-denied","Use your separate registered parent email, not a staff account.");const email=C.normEmail(req.auth.token.email);assert(C.emailOK(email),"permission-denied","Verified email required.");return (await eq("opsContacts","email",email)).filter(x=>x.active===true&&x.verified===true);}
async function parentPupil(req,id){const contacts=await parentContacts(req);assert(contacts.some(c=>c.studentId===id),"permission-denied","This child is not linked to your verified parent account.");const s=await doc("students",validId(id));assert(s&&s.status==="On roll","permission-denied","Contact the school about this student’s access.");return s;}
const {pdfBuffer}=require("./bill-pdf");
exports.spParent=onCall(callableOpts,async req=>{const d=req.data||{};if(d.action==="list"){const L=await parentContacts(req),out=[];for(const c of L){const s=await doc("students",c.studentId);if(s&&s.status==="On roll")out.push({id:s.id,name:s.name||"",school:s.school,cl:s.cl,sec:s.sec});}return {children:out};}const s=await parentPupil(req,d.studentId);if(d.action==="profile")return studentView(s,"parent",true);if(d.action==="pdf"){const i=await doc("opsInvoices",validId(d.invoiceId));assert(i&&i.studentId===s.id&&await liveInvoice(i),"permission-denied","Bill not available.");return {name:"Fee-"+i.ym+".pdf",base64:(await pdfBuffer({...i,bankRegistered:await bankRegistered(i)})).toString("base64")};}err("invalid-argument","Unknown parent action.");});
async function getDaily(school,at){const [settings,events,students,teachers,attendance]=await Promise.all([appSettings(),all("calEv"),eq("students","school",school.id),eq("users","school",school.id),eq("att","day",at)]);return C.dailyReport({school,students,teachers,attendance,settings,events,day:at});}
async function getMonthly(school,ym){const [settings,events,students,teachers,attendance,transactions,invoices,payments,snapshot]=await Promise.all([appSettings(),all("calEv"),eq("students","school",school.id),eq("users","school",school.id),eq("att","ym",ym),monthTransactions(school.id,ym),eq("opsInvoices","school",school.id),eq("feePay","school",school.id),doc("snapshots",C.monthEnd(ym))]);
 const t=transactions.map(t=>({...t,kind:(settings.actions||[]).find(a=>a.code===t.action)?.kind||DEFAULT_KINDS[t.action]||"unknown"}));
 return C.monthlyReport({school,students,teachers,attendance,settings,events,month:ym,transactions:t,invoices:invoices.filter(i=>i.ym===ym),payments:payments.filter(p=>String(p.date||"").startsWith(ym)),snapshot:snapshot?.d?.[school.id]||null});
}
const DEFAULT_KINDS={NEW:"in",OST:"in",READM:"in",APEI_IN:"apei_in",APEI_OUT:"apei_out",WD:"out",SOS:"out",SEC:"sec"};
async function monthTransactions(s,ym){const start=new Date(ym+"-01T00:00:00+05:00"),end=new Date(C.addDays(C.monthEnd(ym),1)+"T00:00:00+05:00");return (await rows(col("transactions").where("at",">=",Timestamp.fromDate(start)).where("at","<",Timestamp.fromDate(end)))).filter(t=>t.school===s);}
// Automatic drafts use the existing fee model and explicitly approved category map.
const billId=(ym,s,c,x)=>[ym,s,...[c,x].map(v=>String(v).replace(/[^\w-]+/g,"~"))].join("_");
const dateAt=(ym,d)=>ym+"-"+String(Math.min(Math.max(1,Number(d)||+C.monthEnd(ym).slice(-2)),+C.monthEnd(ym).slice(-2))).padStart(2,"0");
async function draftSchool(school,ym,ops){const [settings,students,charges,global,no,tx,bills,rets]=await Promise.all([appSettings(),eq("students","school",school.id),eq("feeChg","school",school.id),eq("feeChg","school","ALL"),doc("feeNo",school.id),monthTransactions(school.id,ym),eq("feeBill","ym",ym),eq("feeRet","school",school.id)]);
 const approved=[...charges,...global].filter(c=>c.st==="ok"||c.st===undefined).sort((a,b)=>(a.atMs||0)-(b.atMs||0));const model=feeModel(settings,{[school.id]:school},{chg:approved,no:no?.n||{},isNew:new Set(tx.filter(t=>t.status==="ok"&&((settings.actions||[]).find(a=>a.code===t.action)?.kind||DEFAULT_KINDS[t.action])==="in"&&t.studentId).map(t=>t.studentId))});
 const iss=dateAt(ym,model.layout.dIss),due=dateAt(ym,model.layout.dDue),val=dateAt(ym,model.layout.dVal);const arrears=ops.arrears?rets.filter(x=>x.mode==="list"&&x.day<=iss&&x.day<ym+"-01").sort((a,b)=>b.day.localeCompare(a.day))[0]:null;const seen=new Set(bills.flatMap(b=>Object.keys(b.b||{})));let made=0,skips=0;
 const draftRows=[];for(const p of C.sectionPairs(school)){const R=students.filter(s=>s.status==="On roll"&&s.cl===p.cl&&s.sec===p.sec&&!seen.has(s.id)),items={},problems=[];for(const s of R){const b=model.bill(s,ym,{arr:arrears});if(!b.no)b.prob.push("Bank number not assigned");if(!settings.fee?.cmap)b.prob.push("Explicit fee category map required");if(ops.arrears&&!arrears)b.prob.push("No verified previous arrears return");if(ops.autoIssue&&!settings.fee?.sys)b.prob.push("Save approved fee rates before auto-issuance");if(ops.autoIssue&&!b.refs?.confirmed)b.prob.push("Confirm both payment reference patterns with bank before auto-issuance");if(due<iss||val<due)b.prob.push("Invalid issue/due/validity dates");if(!Number.isFinite(b.g)||b.g<0)b.prob.push("Invalid amount");if(b.prob.length){problems.push({id:s.id,name:s.name||"",problem:b.prob.join("; ")});skips++;continue;}const {prob,...bill}=b;items[s.id]=bill;made++;}
 const id=billId(ym,school.id,p.cl,p.sec),old=bills.find(b=>b.id===id);const q={id,school:school.id,ym,cl:p.cl,sec:p.sec,iss,due,val,b:items,problems,existingSection:!!old,generatedAt:now()};q.fingerprint=C.fingerprint({school:q.school,ym,cl:q.cl,sec:q.sec,iss,due,val,b:items,problems,existingSection:q.existingSection});await ref("opsDrafts",id).set(q);draftRows.push({id,cl:p.cl,sec:p.sec,count:Object.keys(items).length,total:Object.values(items).reduce((n,b)=>n+b.g,0),problems:problems.length,existingSection:!!old,fingerprint:q.fingerprint});}
 return {made,skips,rows:draftRows};
}
// Issue only reviewed drafts which still match a freshly recomputed snapshot. Do not modify a pre-existing section or double bill students.
async function issueDraft(u,school,ym,id,fp,ops){const fresh=await draftSchool(school,ym,ops);const d=await doc("opsDrafts",validId(id));assert(d&&d.school===school.id&&d.ym===ym&&d.fingerprint===fp&&fresh.rows.some(r=>r.id===id),"failed-precondition","Draft changed; review the latest amounts again.");assert(!d.existingSection&&!d.problems.length&&Object.keys(d.b||{}).length,"failed-precondition","Existing, empty, or incomplete section. Use the established fee-bill screen for exceptions.");const target=ref("feeBill",d.id);const newDoc={school:d.school,ym:d.ym,cl:d.cl,sec:d.sec,iss:d.iss,due:d.due,val:d.val,at:FieldValue.serverTimestamp(),atMs:now(),by:u.id,byName:u.name||"Scheduled billing",b:d.b};
 // Serialize issuing operations in this backend by transaction, re-read all issued sections for this month.
 await db.runTransaction(async tx=>{const cur=await tx.get(target);assert(!cur.exists,"already-exists","Section was already issued.");const existing=await tx.get(col("feeBill").where("ym","==",ym));const used=new Set(existing.docs.flatMap(x=>Object.keys(x.data().b||{})));assert(!Object.keys(d.b).some(id=>used.has(id)),"failed-precondition","A student has already been billed this month.");const pupils=await tx.getAll(...Object.keys(d.b).map(id=>ref("students",id)));assert(pupils.every(x=>x.exists&&x.data().school===d.school&&x.data().cl===d.cl&&x.data().sec===d.sec&&x.data().status==="On roll"),"failed-precondition","Student roll changed; regenerate drafts.");tx.create(target,newDoc);});await syncBill(d.id,{...newDoc,at:undefined},await appSettings(),school);return {issued:Object.keys(d.b).length};}
async function draftList(s,ym){return (await eq("opsDrafts","school",s)).filter(d=>d.ym===ym).map(d=>({id:d.id,cl:d.cl,sec:d.sec,iss:d.iss,due:d.due,existingSection:d.existingSection,count:Object.keys(d.b||{}).length,total:Object.values(d.b||{}).reduce((x,b)=>x+b.g,0),problems:d.problems||[],fingerprint:d.fingerprint}));}
async function currentAbsence(s,at){const D=(await eq("att","day",at)).filter(d=>d.school===s.school&&d.cl===s.cl&&d.sec===s.sec);return D.length===1&&C.isAbsence(s,D[0],s.id);}
async function queueAbsence(s,at){if(!await currentAbsence(s,at))return 0;return enqueue("absence:"+at+":"+s.id,s,"absence",{day:at});}

const bankReadyKey=(school,ym)=>C.hash("bank-ready",school,ym);
async function bankRegistered(i){const r=await doc("opsBankReady",bankReadyKey(i.school,i.ym));return !!r&&r.revisions?.[i.id]===i.revision;}
async function bankReview(s,ym){
 await indexForSchool(s,ym);
 const [invoices,settings,school,bankNos,old]=await Promise.all([eq("opsInvoices","school",s),appSettings(),doc("schools",s),doc("feeNo",s),doc("opsBankReady",bankReadyKey(s,ym))]);
 const layout=feeModel(settings,{[s]:school||{}},{chg:[],no:{},isNew:new Set()}).layout;
 const rows=[];let skipped=0;
 for(const i of invoices.filter(i=>i.ym===ym&&!i.cancelled)){
  const expected=billRefs(layout,school,s,ym,bankNos?.n?.[i.studentId]);
  // Compare actual frozen references to the school-approved configuration and bank number.
  if(i.refsConfirmed!==true||!expected.confirmed||expected.cms!==i.cms||expected.one!==i.one||!await liveInvoice(i)||!Number.isFinite(i.g)||i.g<0){skipped++;continue;}
  rows.push({id:i.id,revision:i.revision,name:i.name,adm:i.adm,cl:i.cl,sec:i.sec,cms:i.cms,one:i.one,total:i.g,due:i.due,valid:i.val});
 }
 rows.sort((a,b)=>a.id.localeCompare(b.id));
 // Duplicate identifiers cannot be safely reconciled to different pupils.
 const counts=new Map();for(const r of rows)for(const key of ["cms:"+r.cms,"one:"+r.one])counts.set(key,(counts.get(key)||0)+1);
 const eligible=rows.filter(r=>counts.get("cms:"+r.cms)===1&&counts.get("one:"+r.one)===1);skipped+=rows.length-eligible.length;
 const fingerprint=C.fingerprint(eligible);
 return {rows:eligible,fingerprint,registered:eligible.length>0&&old?.fingerprint===fingerprint,skipped};
}
async function queueBill(i,s){if(i.refsConfirmed!==true||!await bankRegistered(i))return 0;return enqueue("bill:"+i.id+":"+i.revision,s,"bill",{invoiceId:i.id,revision:i.revision});}
async function queueReminder(i,s,ops,at){if(i.refsConfirmed!==true||!await bankRegistered(i)||i.cancelled||!C.dayOK(i.due)||at<C.addDays(i.due,ops.reminderAfter))return 0;const elapsed=Math.floor((Date.parse(at)-Date.parse(C.addDays(i.due,ops.reminderAfter)))/864e5),slot=Math.floor(elapsed/ops.reminderRepeat);if(slot>=ops.maxReminders)return 0;const confirmed=await doc("opsBalances",i.id);if(i.issuedAt<ops.reminderStartMs&&(!confirmed||confirmed.atMs<ops.reminderStartMs))return 0;const p=await eq("feePay","stuId",s.id),bal=C.balance(i,p,confirmed);if(!bal.known||bal.outstanding<=0||(!ops.ledgerComplete&&bal.basis!=="confirmed"))return 0;return enqueue("reminder:"+i.id+":"+i.revision+":"+slot,s,"reminder",{invoiceId:i.id,revision:i.revision,slot});}
// Former records, disciplinary history and signed-off SLCs are restricted to whole-school staff.
const disciplineId=(s,id)=>C.hash("discipline",s,id);
async function formerData(u,d){
 const school=d.school==="ALL"?"ALL":validId(d.school);assert(school==="ALL"?C.top(u):C.finance(u,school),"permission-denied","Former records are limited to your assigned school.");
 const from=d.from,to=d.to;assert(C.dayOK(from)&&C.dayOK(to)&&from<=to&&to<=C.localDay()&&Date.parse(to)-Date.parse(from)<=367*864e5,"invalid-argument","Select a valid period of up to one year.");
 const fetch=n=>school==="ALL"?all(n):eq(n,"school",school);
 const [students,transactions,discipline,certificates,settings,schools]=await Promise.all([fetch("students"),fetch("transactions"),fetch("opsDiscipline"),fetch("opsSLC"),appSettings(),all("schools")]);
 return Former.formerRegister({students,transactions,discipline,certificates,settings,schoolCodes:schools.map(s=>s.id),from,to});
}
async function disciplineAction(u,d){
 const s=await pupilFor(u,d.studentId);assert(C.finance(u,s.school),"permission-denied","Not assigned to your school.");
 const target=ref("opsDiscipline",disciplineId(s.school,s.id));
 const [mv,settings,schools]=await Promise.all([eq("transactions","studentId",s.id),appSettings(),all("schools")]);
 const codes=new Set(schools.map(x=>x.id)),exits=mv.filter(t=>t.status==="ok"&&Former.movementKind(t,settings,codes));
 const active=last=>last?.kind==="suspend"&&!exits.some(t=>Former.movementDay(t)>=last.date);

 if(d.action==="disciplineInfo"){const r=await doc("opsDiscipline",target.id);return {events:r?.events||[],active:active(r?.events?.at(-1)),onRoll:s.status==="On roll",school:s.school};}
 assert(C.top(u),"permission-denied","Only DQ or Super Admin may record or end a disciplinary suspension.");
 const kind=d.kind,date=d.date,reason=safeText(d.reason,500),ret=safeText(d.plannedReturn,10);
 assert(["suspend","reinstate"].includes(kind)&&C.dayOK(date)&&date<=C.localDay()&&reason&&(!ret||kind==="suspend"&&C.dayOK(ret)&&ret>=date),"invalid-argument","Enter a valid date, reason and optional planned return.");
 await db.runTransaction(async tx=>{
  const [sr,dr]=await Promise.all([tx.get(ref("students",s.id)),tx.get(target)]);const pupil=sr.data(),r=dr.exists?dr.data():{studentId:s.id,school:s.school,events:[]},events=r.events||[],last=events.at(-1);
  assert(pupil?.school===s.school&&pupil.status==="On roll","failed-precondition","Suspension applies to an on-roll pupil only; use approved withdrawal for expulsion.");
  assert(!last||date>=last.date,"failed-precondition","The date precedes an existing event.");
  assert(kind==="suspend"?!active(last):active(last),"failed-precondition",kind==="suspend"?"This pupil is already suspended.":"There is no open suspension.");
  assert(events.length<500,"resource-exhausted","Disciplinary register limit reached. Contact administrator.");
  const e={id:C.hash("discipline-event",s.id,now(),events.length),kind,date,reason,plannedReturn:kind==="suspend"?ret:"",name:pupil.name||"",adm:pupil.admNo||"",cl:pupil.cl||"",sec:pupil.sec||"",by:u.id,byName:u.name||u.role,atMs:now()};
  tx.set(target,{studentId:s.id,school:s.school,events:[...events,e]});
 });
 await writeAudit(u,kind==="suspend"?"Student suspended (remains on roll)":"Student reinstated",s.id);
 return {saved:true};
}
async function issueSLC(u,d){
 const s=await pupilFor(u,d.studentId);assert(C.top(u),"permission-denied","Only DQ or Super Admin may issue a leaving certificate.");
 const [moves,settings,schools,school]=await Promise.all([eq("transactions","studentId",s.id),appSettings(),all("schools"),doc("schools",s.school)]);
 const codes=new Set(schools.map(x=>x.id));
 const status=Former.studentStatus(s,moves.filter(t=>t.status==="ok").map(t=>({...t,_kind:Former.movementKind(t,settings,codes)})),codes,null);
 assert(Former.permanent(status)&&C.dayOK(s.leftDate)&&s.leftDate<=C.localDay()&&(!C.dayOK(s.admDate)||s.leftDate>=s.admDate)&&s.admNo&&s.name,"failed-precondition","A leaving certificate requires a recorded permanent exit, admission number and verified leaving date. Internal transfers and suspensions do not qualify.");
 assert(d.confirmed===true,"failed-precondition","Confirm the school record and authorization first.");
 const key=C.hash("slc",s.school,s.id,s.leftDate),target=ref("opsSLC",key),year=C.localDay().slice(0,4),seq=ref("opsSLCSeq",C.hash(s.school,year));
 const cert=await db.runTransaction(async tx=>{
  const [p,old,q]=await Promise.all([tx.get(ref("students",s.id)),tx.get(target),tx.get(seq)]);const pupil=p.data();
  assert(pupil?.school===s.school&&pupil.status===s.status&&pupil.leftDate===s.leftDate&&pupil.name===s.name&&pupil.admNo===s.admNo,"failed-precondition","Student record changed. Review again.");
  if(old.exists)return {...old.data(),id:old.id};
  const n=(q.data()?.next||0)+1,number="SLC/"+s.school+"/"+year+"/"+String(n).padStart(5,"0");
  const c={id:key,number,school:s.school,schoolName:school?.name||s.school,studentId:s.id,name:s.name,father:s.father||"",adm:s.admNo,cl:s.cl||"",sec:s.sec||"",admDate:s.admDate||"",leftDate:s.leftDate,status,issuedDate:C.localDay(),issuedBy:u.id,issuedByName:u.name||u.role,atMs:now()};
  tx.set(seq,{school:s.school,year,next:n});tx.create(target,c);return c;
 });
 await writeAudit(u,"School leaving certificate issued / retrieved",cert.number);
 return cert;
}
// Commands are server-authorised; no client can write contacts, delivery, invoices, balances, reports or notices directly.
exports.spOperations=onCall(callableOpts,async req=>{const u=await staff(req),d=req.data||{},a=d.action;
 if(a==="config"){assert(u.role==="superadmin","permission-denied","Super Admin only.");return {settings:await getOps(),portal:portalUrl.value(),bucketConfigured:!!backupBucket.value()};}
 if(a==="saveConfig"){assert(u.role==="superadmin","permission-denied","Super Admin only.");const old=await getOps(),next=C.config(d.settings);assert(!next.autoIssue||next.drafts,"invalid-argument","Enable drafts before automatic issuing.");await ref("opsSettings","main").set({...next,billStartMs:next.billSend&&!old.billSend||next.delivery&&!old.delivery?now():old.billStartMs,absenceStartDay:next.absence&&!old.absence?C.localDay():old.absenceStartDay,deliveryStartMs:next.delivery&&!old.delivery?now():old.deliveryStartMs,reminderStartMs:next.reminders&&!old.reminders?now():old.reminderStartMs,by:u.id,updatedAt:now()});await writeAudit(u,"Operations configuration changed","Scheduled settings");return next;}
 if(a==="contact")return changeContact(u,d);
 if(a==="formerRegister")return formerData(u,d);
 if(a==="disciplineInfo"||a==="disciplineSave")return disciplineAction(u,d);
 if(a==="issueSLC")return issueSLC(u,d);
 if(a==="profile"){const s=await pupilFor(u,d.studentId);return studentView(s,"staff",C.finance(u,s.school),C.manage(u,s.school));}
 if(a==="pdf"){const s=await pupilFor(u,d.studentId);assert(C.finance(u,s.school),"permission-denied","Fee access not granted.");const i=await doc("opsInvoices",validId(d.invoiceId));assert(i&&i.studentId===s.id&&await liveInvoice(i),"not-found","Bill not available.");return {name:"Fee-"+i.ym+".pdf",base64:(await pdfBuffer({...i,bankRegistered:await bankRegistered(i)})).toString("base64")};}
 if(a==="backupRuns"){assert(u.role==="superadmin","permission-denied","Super Admin only.");return (await all("opsBackupRuns")).sort((a,b)=>b.atMs-a.atMs).slice(0,40);}
 if(a==="backupNow"){assert(u.role==="superadmin","permission-denied","Super Admin only.");return exportBackup("manual",u.id);}
 const sc=await schoolFor(u,d.school,false);if(a==="daily"||a==="monthly"){const r=a==="daily"?await getDaily(sc,day(d.day)):await getMonthly(sc,month(d.month));return C.filterReport(u,r);}
 const ops=await getOps();
 if(a==="reportHistory"){const src=await eq(d.kind==="daily"?"opsDaily":"opsMonthly","school",sc.id);return src.sort((a,b)=>String(b.day||b.month).localeCompare(a.day||a.month)).slice(0,31).map(r=>C.filterReport(u,r));}
 assert(C.finance(u,sc.id),"permission-denied","Only school leadership and fee staff.");
 if(a==="deliveryLog"){const L=await eq("opsDelivery","school",sc.id);return L.sort((a,b)=>b.createdAt-a.createdAt).slice(0,300).map(({destHash,...r})=>r);}
 if(a==="drafts")return draftList(sc.id,month(d.month));
 assert(C.manage(u,sc.id),"permission-denied","Only concerned clerk, DQ or Super Admin.");
 if(a==="draftGenerate")return draftSchool(sc,month(d.month),ops);
 if(a==="draftPreview"){const b=await doc("opsDrafts",validId(d.draftId));assert(b&&b.school===sc.id,"permission-denied","Draft not assigned.");return b;}
 if(a==="draftIssue"){const result=await issueDraft(u,sc,month(d.month),d.draftId,d.fingerprint,ops);await writeAudit(u,"Issue reviewed monthly draft",d.draftId);return result;}
 if(a==="indexBills"){const ym=d.month?month(d.month):null;return {indexed:await indexForSchool(sc.id,ym)};}
 if(a==="confirmBalance"){const i=await doc("opsInvoices",validId(d.invoiceId));assert(i&&i.school===sc.id&&!i.cancelled,"not-found","Invoice not assigned.");const p=await eq("feePay","stuId",i.studentId),b=C.balance(i,p);const value=Number(d.outstanding);assert(d.confirmed===true&&Number.isFinite(value)&&value>=0&&value<=i.g,"invalid-argument","Confirm a reconciled outstanding balance.");await ref("opsBalances",i.id).set({school:sc.id,invoiceId:i.id,revision:i.revision,fingerprint:b.fingerprint,outstanding:value,by:u.id,atMs:now()});await writeAudit(u,"Confirm outstanding fee",i.id);return {outstanding:value};}
 if(a==="publishNotice"){const title=safeText(d.title,120),body=safeText(d.body,3000),cl=safeText(d.cl,50),sec=safeText(d.sec,50);assert(title&&body&&(!sec||cl)&&(!cl||C.sectionPairs(sc).some(p=>p.cl===cl&&(!sec||p.sec===sec))),"invalid-argument","Enter valid notice and class scope.");await col("opsNotices").add({school:sc.id,title,body,cl,sec,active:true,atMs:now(),by:u.id});return {published:true};}
 if(a==="withdrawNotice"){const n=await doc("opsNotices",validId(d.noticeId));assert(n&&n.school===sc.id,"permission-denied","Notice is not assigned.");await ref("opsNotices",n.id).update({active:false,withdrawnAt:now(),withdrawnBy:u.id});return {withdrawn:true};}
 if(a==="listNotices")return (await eq("opsNotices","school",sc.id)).sort((a,b)=>b.atMs-a.atMs).slice(0,100);
 if(a==="bankReview")return bankReview(sc.id,month(d.month));
 if(a==="bankConfirm"){assert(C.top(u),"permission-denied","DQ Office or Super Admin must confirm bank registration.");const ym=month(d.month),r=await bankReview(sc.id,ym);assert(d.confirmed===true&&r.rows.length&&d.fingerprint===r.fingerprint,"failed-precondition","Review the current register and confirm actual bank registration first.");assert(r.rows.length<=5000,"resource-exhausted","Too many invoices for this register; contact administrator.");await ref("opsBankReady",bankReadyKey(sc.id,ym)).set({school:sc.id,ym,fingerprint:r.fingerprint,revisions:Object.fromEntries(r.rows.map(x=>[x.id,x.revision])),confirmedBy:u.id,atMs:now()});await writeAudit(u,"Bank registration confirmed by owner",sc.id+" "+ym+" ("+r.rows.length+" invoices)");return {confirmed:r.rows.length};}
 if(a==="queueBills"){assert(ops.delivery&&ops.billSend,"failed-precondition","Enable bill and delivery automation first.");assert(d.confirmed===true,"failed-precondition","Confirm dispatch to verified guardians.");const ym=month(d.month);await indexForSchool(sc.id,ym);const I=(await eq("opsInvoices","school",sc.id)).filter(i=>i.ym===ym&&!i.cancelled),ids=Array.isArray(d.ids)?new Set(d.ids):null;let count=0,skippedUnconfirmed=0,skippedUnregistered=0;for(const i of I){if(ids&&!ids.has(i.id))continue;if(i.refsConfirmed!==true){skippedUnconfirmed++;continue;}if(!await bankRegistered(i)){skippedUnregistered++;continue;}const s=await doc("students",i.studentId);if(s&&s.status==="On roll"&&s.school===sc.id)count+=await queueBill(i,s);}return {queued:count,skippedUnconfirmed,skippedUnregistered};}
 if(a==="retry"){const j=await doc("opsDelivery",validId(d.jobId));assert(j&&j.school===sc.id&&j.state==="failed"&&d.confirmed===true,"failed-precondition","Only definite failures may be retried.");await db.runTransaction(async tx=>{const s=await tx.get(ref("opsDelivery",j.id));assert(s.data().state==="failed","failed-precondition","Job changed.");tx.update(s.ref,{state:"queued",retryAt:now(),retryBy:u.id});});return {queued:true};}
 err("invalid-argument","Unknown operations action.");});
// Export only the managed Firestore database to a configured private bucket.
// A successful request is not a completed backup: poll the long-running operation.
const adminExport=new v1.FirestoreAdminClient();
async function exportBackup(kind,actor){const bucket=String(backupBucket.value()||"").replace(/^gs:\/\//,"").replace(/\/$/,"");assert(/^[a-z0-9][a-z0-9._-]{1,220}[a-z0-9]$/.test(bucket),"failed-precondition","Configure the private SP_BACKUP_BUCKET parameter first.");
 const project=process.env.GCLOUD_PROJECT||process.env.GOOGLE_CLOUD_PROJECT||process.env.GCP_PROJECT;assert(project,"failed-precondition","Project ID is unavailable.");const at=C.localDay(),id=kind==="scheduled"?C.hash("backup",at):C.hash("backup",actor,now()),r=ref("opsBackupRuns",id),prefix="gs://"+bucket+"/strength-portal/"+at+"/"+id;
 try{await r.create({kind,actor,atMs:now(),day:at,state:"requesting",prefix});}catch(e){if(e.code===6)return {existing:true};throw e;}
 try{const [op]=await adminExport.exportDocuments({name:`projects/${project}/databases/(default)`,outputUriPrefix:prefix,collectionIds:[]});await r.update({state:"running",operation:op.name});return {state:"running",id};}catch(e){await r.update({state:"unknown",error:"Export request failed or timed out. Check Google Cloud operations before retrying."});throw new HttpsError("unavailable","Backup request did not complete. Check the backup log and Google Cloud operations.");}}
async function pollBackups(){for(const r of (await all("opsBackupRuns")).filter(r=>r.state==="running"&&r.operation).slice(0,20)){try{const [op]=await adminExport.operationsClient.getOperation({name:r.operation});if(op.done)await ref("opsBackupRuns",r.id).update({state:op.error?"failed":"completed",finishedAt:now(),...(op.error?{error:"Managed export operation failed"}:{})});}catch(e){console.warn("Checking export progress failed",e.code||"unknown");}}}
function providerSettings(){try{return JSON.parse(deliveryConfig.value()||"{}");}catch{return {};}}
const endpoint=()=>{const u=portalUrl.value();try{const x=new URL(u);return x.protocol==="https:"?x.href:"";}catch{return "";}};
function messageText(job,invoice){const url=endpoint();if(!url)throw Object.assign(Error("Parent portal URL has not been configured."),{definite:true});if(job.kind==="absence")return {subject:"School attendance notice",text:"A recorded absence for "+job.payload.day+" is available in the school parent portal. Please sign in to review: "+url};if(job.kind==="bill")return {subject:"Monthly school fee bill — "+invoice.ym,text:"Your issued school fee bill is available. Sign in to the parent portal to view it securely: "+url};return {subject:"School fee reminder — "+invoice.ym,text:"A confirmed fee balance remains outstanding. Please sign in to view the current bill and balance: "+url};}
async function providerSend(job,dest,invoice,provider){const msg=messageText(job,invoice),bad=s=>Object.assign(Error(s),{definite:true});let response;
 if(job.channel==="email"){const cfg=provider.sendgrid||{};if(!cfg.apiKey||!cfg.from)throw bad("Email provider is not configured.");const payload={personalizations:[{to:[{email:dest}]}],from:{email:cfg.from},subject:msg.subject,content:[{type:"text/plain",value:msg.text}]};if(job.kind==="bill"){const pdf=await pdfBuffer(invoice);payload.attachments=[{content:pdf.toString("base64"),filename:"Fee-"+invoice.ym+".pdf",type:"application/pdf",disposition:"attachment"}];}
  response=await fetch("https://api.sendgrid.com/v3/mail/send",{method:"POST",headers:{Authorization:"Bearer "+cfg.apiKey,"Content-Type":"application/json"},body:JSON.stringify(payload),signal:AbortSignal.timeout(20000)});
  if(response.status===202)return {provider:"sendgrid",providerId:response.headers.get("x-message-id")||"",state:"accepted"};
 }else {const cfg=provider.twilio||{};if(!/^AC[0-9a-f]{32}$/i.test(cfg.accountSid||"")||!cfg.authToken)throw bad("Mobile provider is not configured.");const body=new URLSearchParams();if(job.channel==="whatsapp"){const contentSid=cfg.templates?.[job.kind];if(!cfg.whatsappFrom||!/^HX[0-9a-f]{32}$/i.test(contentSid||""))throw bad("Approved WhatsApp sender/template missing.");body.set("From",cfg.whatsappFrom.startsWith("whatsapp:")?cfg.whatsappFrom:"whatsapp:"+cfg.whatsappFrom);body.set("To","whatsapp:"+dest);body.set("ContentSid",contentSid);body.set("ContentVariables",JSON.stringify({"1":job.kind==="absence"?job.payload.day:invoice.ym,"2":endpoint()}));}else{if(!cfg.smsFrom)throw bad("SMS sender is not configured.");body.set("From",cfg.smsFrom);body.set("To",dest);body.set("Body",msg.text);}
  response=await fetch("https://api.twilio.com/2010-04-01/Accounts/"+cfg.accountSid+"/Messages.json",{method:"POST",headers:{Authorization:"Basic "+Buffer.from(cfg.accountSid+":"+cfg.authToken).toString("base64"),"Content-Type":"application/x-www-form-urlencoded"},body,signal:AbortSignal.timeout(20000)});
  if(response.ok){const data=await response.json();return {provider:"twilio",providerId:data.sid||"",state:"accepted"};}
 }
 // A timeout/5xx may have accepted the message. Do not automatically retry unknown outcomes.
 throw Object.assign(Error("Provider returned HTTP "+response.status),{definite:response.status>=400&&response.status<500&&response.status!==408});
}
async function validateJob(j,ops){const [s,c]=await Promise.all([doc("students",j.studentId),doc("opsContacts",j.studentId)]);if(!s||s.status!=="On roll"||s.school!==j.school)return null;const channel=C.deliveryChannels(c).find(x=>x.channel===j.channel&&C.hash(x.destination)===j.destHash);if(!channel)return null;
 if(j.kind==="absence"){if(!ops.absence||!await currentAbsence(s,j.payload.day)||C.localDay()!==j.payload.day)return null;return {dest:channel.destination};}
 const i=await doc("opsInvoices",j.payload.invoiceId);if(!i||i.refsConfirmed!==true||i.revision!==j.payload.revision||!await liveInvoice(i)||!await bankRegistered(i))return null;
 if(j.kind==="bill"){if(!ops.billSend)return null;return {dest:channel.destination,invoice:{...i,bankRegistered:true}};}
 if(!ops.reminders)return null;const p=await eq("feePay","stuId",s.id),b=C.balance(i,p,await doc("opsBalances",i.id));if(!b.known||b.outstanding<=0||(!ops.ledgerComplete&&b.basis!=="confirmed"))return null;return {dest:channel.destination,invoice:{...i,bankRegistered:true}};
}
async function claim(j){return db.runTransaction(async tx=>{const snap=await tx.get(ref("opsDelivery",j.id));if(snap.data()?.state!=="queued")return false;tx.update(snap.ref,{state:"sending",attemptAt:now(),attempts:FieldValue.increment(1)});return true;});}
async function sendQueue(ops){if(!ops.enabled||!ops.delivery)return;const provider=providerSettings();for(const j of await rows(col("opsDelivery").where("state","==","sending").limit(100)))if(j.attemptAt<now()-15*60e3)await ref("opsDelivery",j.id).update({state:"unknown",note:"Prior attempt stopped before receipt. Verify provider log; no automatic retry."});for(const j of await rows(col("opsDelivery").where("state","==","queued").limit(50))){if(!await claim(j))continue;let v;try{v=await validateJob(j,ops);}catch(e){await ref("opsDelivery",j.id).update({state:"failed",note:"Validation unavailable; message not sent."});continue;}if(!v){await ref("opsDelivery",j.id).update({state:"cancelled",note:"Source, consent, assignment or balance no longer eligible."});continue;}try{const status=await providerSend(j,v.dest,v.invoice,provider);await ref("opsDelivery",j.id).update({...status,acceptedAt:now(),note:"Provider accepted message; delivery is not yet confirmed."});}catch(e){await ref("opsDelivery",j.id).update({state:e.definite?"failed":"unknown",note:e.definite?safeText(e.message,160):"Provider outcome uncertain. Check provider log before any resend."});}}
 const t=provider.twilio||{};if(t.accountSid&&t.authToken)for(const j of (await rows(col("opsDelivery").where("state","==","accepted").limit(100))).filter(j=>j.provider==="twilio"&&/^SM[0-9a-f]{32}$/i.test(j.providerId||"")&&j.acceptedAt>now()-7*864e5)){try{const result=await fetch("https://api.twilio.com/2010-04-01/Accounts/"+t.accountSid+"/Messages/"+j.providerId+".json",{headers:{Authorization:"Basic "+Buffer.from(t.accountSid+":"+t.authToken).toString("base64")},signal:AbortSignal.timeout(10000)});if(result.ok){const m=await result.json();if(["delivered","read","failed","undelivered"].includes(m.status))await ref("opsDelivery",j.id).update({state:["delivered","read"].includes(m.status)?"delivered":"failed",providerStatus:m.status,statusAt:now()});}}catch(e){console.warn("Provider receipt not available");}}
}
exports.spDelivery=onSchedule({...runOpts,schedule:"every 10 minutes",timeZone:zone,secrets:[deliveryConfig]},async()=>sendQueue(await getOps()));
async function scheduleTick(){const ops=await getOps();await pollBackups();if(!ops.enabled)return;const p=C.datePart(),at=C.localDay(),ym=at.slice(0,7),hour=Number(p.hour),weekday=new Date(at+"T12:00:00Z").getUTCDay(),schools=(await all("schools")).filter(s=>s.active!==false&&C.sectionPairs(s).length);
 if(ops.backups&&weekday===ops.backupDay&&hour===ops.backupHour)try{await exportBackup("scheduled","scheduler");}catch(e){console.error("Scheduled backup:",e.code||"error");}
 const afterCutoff=hour>=ops.cutoff&&hour<=22;
 for(const sc of schools){try{
   if(afterCutoff&&(ops.daily||ops.absence)){const report=await getDaily(sc,at);if(ops.daily)await ref("opsDaily",C.hash(sc.id,at)).set({...report,generatedAt:now()});if(ops.absence&&ops.delivery&&at>=ops.absenceStartDay&&!report.off){const students=await eq("students","school",sc.id),D=(await eq("att","day",at)).filter(d=>d.school===sc.id),M=new Map(students.map(s=>[s.id,s]));for(const d of D)for(const sid of d.a||[]){const s=M.get(sid);if(s&&C.isAbsence(s,d,sid)&&D.filter(x=>x.cl===s.cl&&x.sec===s.sec).length===1)await enqueue("absence:"+at+":"+sid,s,"absence",{day:at});}}}
   if(ops.monthly&&+p.day<=7&&hour>=6){const m=C.priorMonth(ym),id=C.hash(sc.id,m);if(!await doc("opsMonthly",id)){await indexForSchool(sc.id,m);const report=await getMonthly(sc,m);await ref("opsMonthly",id).set({...report,generatedAt:now()});}}
   if(ops.drafts&&+p.day>=ops.issueDay&&hour>=7){const k=C.hash("draft",sc.id,ym);if(!await doc("opsRuns",k)){const result=await draftSchool(sc,ym,ops);if(ops.autoIssue){const u={id:"scheduler",name:"Monthly billing automation"};for(const d of result.rows.filter(d=>d.count&&!d.problems&&!d.existingSection)){try{await issueDraft(u,sc,ym,d.id,d.fingerprint,ops);}catch(e){console.warn("Auto issuance skipped",sc.id,d.cl,d.sec,e.code||"error");}}}await ref("opsRuns",k).set({school:sc.id,ym,kind:"draft",atMs:now(),made:result.made,skips:result.skips});}}
   if(ops.delivery&&(ops.billSend||ops.reminders)&&hour>=8&&hour<=22){const invoices=(await eq("opsInvoices","school",sc.id)).filter(i=>!i.cancelled&&i.ym<=ym&&i.ym>=C.priorMonth(ym));const pupils=new Map((await eq("students","school",sc.id)).filter(s=>s.status==="On roll").map(s=>[s.id,s]));for(const i of invoices){const s=pupils.get(i.studentId);if(!s)continue;if(ops.billSend&&i.ym===ym&&i.revisedAt>=ops.billStartMs&&i.issuedAt>=ops.billStartMs)await queueBill(i,s);if(ops.reminders)await queueReminder(i,s,ops,at);}}
 }catch(e){console.error("Scheduled school operation failed",sc.id,e.code||"error");}}
}
exports.spSchedule=onSchedule({...runOpts,schedule:"0 * * * *",timeZone:zone},scheduleTick);

// Parent facilitation: server-only intake, routing and tracking.
Object.assign(exports,require("./parent-requests").install(db));
