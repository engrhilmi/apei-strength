// Run ONLY against a disposable Firestore emulator; no providers or scheduled jobs are executed.
"use strict";
if(!process.env.FIRESTORE_EMULATOR_HOST||!String(process.env.GCLOUD_PROJECT||"").startsWith("demo-"))throw Error("An isolated demo Firestore emulator is required.");
const A=require("node:assert/strict"),{getFirestore}=require("firebase-admin/firestore"),{spOperations,spParent}=require("../index"),C=require("../core");
const db=getFirestore(),day=C.localDay(),ym=day.slice(0,7),sc="V64-SYN",other="V64-OTHER",student="v64child1",student2="v64child2",email="guardian-v64@example.com";
const staff=(uid,data)=>spOperations.run({auth:{uid,token:{}},data}),parent=(data,verified=true)=>spParent.run({auth:{uid:"v64guardian",token:{email,email_verified:verified}},data});
const set=(c,id,d)=>db.collection(c).doc(id).set(d);
(async()=>{await Promise.all([
set("settings","app",{lockOn:false,fee:{cmap:{Civilian:"C"}},bill:{cms:"{MM}{YY}{NO}",sch:{[sc]:{p:"123456{NO}",confirmed:"yes",style:"modern"}}},weekend:[0,6]}),
set("schools",sc,{name:"Synthetic School",grp:"APSACS",classes:[{cl:"IV",secs:[{s:"A"},{s:"B"}]}]}),
set("users","v64sa",{active:true,role:"superadmin",school:"ALL",name:"SA"}),
set("users","v64clerk",{active:true,role:"clerk",school:sc,name:"Clerk"}),
set("users","v64head",{active:true,role:"principal",school:sc,headMode:true,headSchool:sc,headSections:["IV|A"]}),
set("users","v64teacher",{active:true,role:"teacher",school:sc,tcl:"IV",tsec:"A",name:"Teacher One"}),
set("users","v64other",{active:true,role:"clerk",school:other}),
set("students",student,{name:"Synthetic One",school:sc,cl:"IV",sec:"A",status:"On roll",admNo:"001",cat:"Civilian"}),
set("students",student2,{name:"Synthetic Two",school:sc,cl:"IV",sec:"B",status:"On roll",admNo:"002",cat:"Civilian"}),
set("feeNo",sc,{n:{[student]:"00123",[student2]:"00124"}}),
set("att","v64att",{school:sc,cl:"IV",sec:"A",day,ym,n:1,p:0,a:[student],l:[],by:"Teacher One",byUid:"v64teacher",atMs:1}),
set("attHistory",student+"~"+ym,{stuId:student,ym,cells:{v64att:{day,school:"OLD",cl:"III",sec:"C",source:"old",kind:"A",st:"A",atMs:1}}})
]);
const report=await staff("v64head",{action:"daily",school:sc,day});A.equal(report.rows.length,1);A.equal(report.rows[0].teachers[0].uid,"v64teacher");A.equal(report.rows[0].teachers[0].personal,true);await A.rejects(staff("v64other",{action:"daily",school:sc,day}),{code:"permission-denied"});await A.rejects(staff("v64head",{action:"profile",studentId:student2}),{code:"permission-denied"});console.log("PASS callable actual Firestore reads enforce exact school/class access");
await A.rejects(parent({action:"list"},false),{code:"unauthenticated"});A.equal((await parent({action:"list"})).children.length,0);
await staff("v64clerk",{action:"contact",studentId:student,email,verified:true,emailConsent:true,phone:"03001234567",smsConsent:true});
A.equal((await parent({action:"list"})).children[0].id,student);await A.rejects(parent({action:"profile",studentId:student2}),{code:"permission-denied"});
const p=await parent({action:"profile",studentId:student});A.equal(p.attendance[0].school,"OLD");console.log("PASS parent verified identity, explicit link, historical attendance and denied other pupil");
const drafts=await staff("v64clerk",{action:"draftGenerate",school:sc,month:ym});const d=drafts.rows.find(x=>x.sec==="A");A.equal(d.count,1);A.equal(d.problems,0);const preview=await staff("v64clerk",{action:"draftPreview",school:sc,draftId:d.id});A.equal(preview.b[student].g,9680);await A.rejects(staff("v64clerk",{action:"draftIssue",school:sc,month:ym,draftId:d.id,fingerprint:"incorrect"}),{code:"failed-precondition"});A.equal((await staff("v64clerk",{action:"draftIssue",school:sc,month:ym,draftId:d.id,fingerprint:d.fingerprint})).issued,1);await A.rejects(staff("v64clerk",{action:"draftIssue",school:sc,month:ym,draftId:d.id,fingerprint:d.fingerprint}),{code:"failed-precondition"});console.log("PASS reviewed draft generation, exact existing fee model, stale review and duplicate rejected");
const profile=await parent({action:"profile",studentId:student});A.equal(profile.invoices.length,1);const inv=profile.invoices[0];A.equal(inv.g,9680);const pdf=await parent({action:"pdf",studentId:student,invoiceId:inv.id});A.equal(Buffer.from(pdf.base64,"base64").subarray(0,4).toString(),"%PDF");console.log("PASS issued parent PDF built from approved freeze");
await staff("v64clerk",{action:"publishNotice",school:sc,cl:"IV",sec:"A",title:"Notice",body:"School information"});A.equal((await parent({action:"profile",studentId:student})).notices.length,1);
await staff("v64sa",{action:"saveConfig",settings:{enabled:false,delivery:true,billSend:true}});const held=await staff("v64clerk",{action:"queueBills",school:sc,month:ym,confirmed:true});A.equal(held.queued,0);A.equal(held.skippedUnregistered,1);
const register=await staff("v64clerk",{action:"bankReview",school:sc,month:ym});A.equal(register.rows.length,1);A.equal(register.registered,false);A.equal(register.rows[0].cms,ym.slice(5)+ym.slice(2,4)+"00123");
await A.rejects(staff("v64clerk",{action:"bankConfirm",school:sc,month:ym,fingerprint:register.fingerprint,confirmed:true}),{code:"permission-denied"});
await A.rejects(staff("v64sa",{action:"bankConfirm",school:sc,month:ym,fingerprint:"stale",confirmed:true}),{code:"failed-precondition"});
A.equal((await staff("v64sa",{action:"bankConfirm",school:sc,month:ym,fingerprint:register.fingerprint,confirmed:true})).confirmed,1);
A.equal((await parent({action:"profile",studentId:student})).invoices[0].bankRegistered,true);
A.equal((await staff("v64clerk",{action:"queueBills",school:sc,month:ym,confirmed:true})).queued,2);A.equal((await staff("v64clerk",{action:"queueBills",school:sc,month:ym,confirmed:true})).queued,0);const log=await staff("v64clerk",{action:"deliveryLog",school:sc});A.equal(log.length,2);A.ok(log.every(x=>x.state==="queued"&&!x.destHash));console.log("PASS verified channels queued once, no outbound delivery and masked log");
await db.collection("feeBill").doc(d.id).update({due:day});await A.rejects(parent({action:"pdf",studentId:student,invoiceId:inv.id}),{code:"permission-denied"});A.equal((await parent({action:"profile",studentId:student})).invoices.length,0);const revised=await staff("v64sa",{action:"bankReview",school:sc,month:ym});A.equal(revised.registered,false);A.notEqual(revised.fingerprint,register.fingerprint);A.equal((await staff("v64clerk",{action:"queueBills",school:sc,month:ym,confirmed:true})).queued,0);
await staff("v64clerk",{action:"contact",studentId:student,revoke:true});await A.rejects(parent({action:"profile",studentId:student}),{code:"permission-denied"});console.log("PASS stale bill index rejected and active guardian link revoked");
const range={action:"formerRegister",school:sc,from:day.slice(0,4)+"-01-01",to:day};
await A.rejects(staff("v64head",range),{code:"permission-denied"});
await A.rejects(staff("v64other",range),{code:"permission-denied"});
await A.rejects(staff("v64clerk",{...range,school:"ALL"}),{code:"permission-denied"});
await A.rejects(staff("v64clerk",{action:"disciplineSave",studentId:student2,kind:"suspend",date:day,reason:"Synthetic"}),{code:"permission-denied"});
A.equal((await staff("v64sa",{action:"disciplineSave",studentId:student2,kind:"suspend",date:day,reason:"Synthetic"})).saved,true);
A.equal((await db.collection("students").doc(student2).get()).data().status,"On roll");
A.equal((await staff("v64clerk",range)).rows.find(x=>x.studentId===student2).status,"Suspended");
await A.rejects(staff("v64sa",{action:"issueSLC",studentId:student2,confirmed:true}),{code:"failed-precondition"});
await A.rejects(staff("v64sa",{action:"disciplineSave",studentId:student2,kind:"suspend",date:day,reason:"Duplicate"}),{code:"failed-precondition"});
await staff("v64sa",{action:"disciplineSave",studentId:student2,kind:"reinstate",date:day,reason:"Synthetic end"});
A.ok(!(await staff("v64clerk",range)).rows.some(x=>x.studentId===student2));
console.log("PASS suspension scope, on-roll status, duplicate rejection, reinstatement and SLC denial");
await db.collection("students").doc(student2).update({status:"Expelled",leftDate:day,leftReason:"Synthetic order"});
await set("transactions","v642-exit",{status:"ok",action:"WD",exitKind:"Expelled",school:sc,studentId:student2,eff:day});
await A.rejects(staff("v64clerk",{action:"issueSLC",studentId:student2,confirmed:true}),{code:"permission-denied"});
const cert=await staff("v64sa",{action:"issueSLC",studentId:student2,confirmed:true});
A.equal(cert.status,"Expelled");A.equal((await staff("v64sa",{action:"issueSLC",studentId:student2,confirmed:true})).number,cert.number);
const reg=await staff("v64clerk",range);A.equal(reg.certificates.length,1);A.equal(reg.totals[0].expelled,1);
console.log("PASS permanent expulsion reporting and idempotent authorized SLC");
console.log("RESULT: 8/8 callable Firestore emulator scenarios passed");
})().then(()=>db.terminate()).catch(async e=>{console.error(e);await db.terminate();process.exitCode=1;});
