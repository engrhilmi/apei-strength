"use strict";
const {test}=require("node:test"),A=require("node:assert/strict"),M=require("../parent-request-model");
const {api}=require("../parent-requests"),{createHash}=require("node:crypto");
const cfg=M.config({enabled:true,schools:["A","B"],regional:{rd:["A"]}});
const request={school:"A",category:"intra-transfer",parent:"Guardian",student:"Pupil",admNo:"123",className:"IV",contact:"03001234567",message:"Please transfer my child",destination:"B"};
test("configuration is fail-closed, complaint routing is immutable, custom category fields and scopes",()=>{
 A.equal(M.config().enabled,false);const c=M.config({enabled:true,schools:["A"],categories:[{id:"complaint",label:"Complaint",route:["clerk"],days:2,confidential:false},{id:"new-test",label:"New",route:["teacher","head"],required:["Reason"],schools:["A"]}]});
 A.deepEqual(c.categories[0].route,["hq"]);A.equal(c.categories[0].confidential,true);
 A.throws(()=>M.parse(c,{...request,category:"new-test"}),/required field/);
 A.equal(M.parse(c,{...request,category:"new-test",extra:{0:"Example"}}).input.extra.f0.value,"Example");
 A.throws(()=>M.config({categories:[{id:"x",label:"X",route:["unknown"]}]}));
});
test("transfer and phone validation; external inter-APEI has explicit source and target",()=>{
 A.equal(M.parse(cfg,request).input.contact,"+923001234567");
 A.throws(()=>M.parse(cfg,{...request,destination:"A"}),/different destination/);
 A.throws(()=>M.parse(cfg,{...request,category:"inter-transfer",destination:"UNKNOWN",externalSchool:"Outside"}));
 A.equal(M.parse(cfg,{...request,category:"inter-transfer",destination:"A",externalSchool:"Outside"}).input.externalSchool,"Outside");
 A.throws(()=>M.parse(cfg,{...request,contact:"not a phone"}));A.throws(()=>M.parse(cfg,{...request,admNo:""}));
});
test("DQ/SA oversight, confidential complaints, exact class/section routing, regional jurisdiction",()=>{
 const clerk={active:true,role:"clerk",school:"A"},head={active:true,role:"principal",school:"A",headMode:true,headSections:["IV|A"]},teacher={active:true,role:"teacher",school:"A",tcl:"IV",tsec:"A"},regional={active:true,role:"viewer",regionalPost:"rd",school:"ALL"};
 const r={school:"A",status:"pending",studentId:"p",verified:true,className:"IV",section:"A",route:["teacher","head"],stage:0};
 A.equal(M.actor(teacher,r,cfg),true);A.equal(M.actor(head,r,cfg),false);A.equal(M.actor(head,{...r,stage:1},cfg),true);
 A.equal(M.scoped({...teacher,tsec:"B"},r,cfg),false);A.equal(M.scoped(clerk,r,cfg),false);
 A.equal(M.scoped(regional,r,cfg),true);A.equal(M.scoped(regional,{...r,school:"B"},cfg),false);
 for(const u of [clerk,head,teacher,regional])A.equal(M.scoped(u,{...r,confidential:true},cfg),false);
 A.equal(M.scoped({role:"hq"},{...r,confidential:true},cfg),true);
 A.equal(M.scoped(teacher,{...r,verified:false},cfg),false);
 A.equal(M.actor({role:"hq"},r,cfg),false);A.equal(M.nextEscalation(r),"head");
 A.equal(new Date(M.deadline(Date.parse("2026-12-25T08:00:00Z"),1)).toISOString(),"2026-12-28T08:00:00.000Z");
});
// Test callable adapter against a small in-memory Firestore interface. The separate
// emulator suite exercises the real transaction/query implementation in CI.
function fakeDB(){
 const data=new Map();let seq=0;
 const clone=v=>v===undefined?undefined:structuredClone(v);
 const snap=(path)=>({id:path.split("/").at(-1),ref:ref(path),exists:data.has(path),data:()=>clone(data.get(path))});
 const ref=path=>({id:path.split("/").at(-1),path,get:async()=>snap(path),collection:n=>collection(path+"/"+n)});
 function collection(path,filters=[],order="",desc=false,cap=Infinity,cursor=""){
  return {doc:id=>ref(path+"/"+(id||"auto"+(++seq))),where:(k,op,v)=>collection(path,[...filters,[k,op,v]],order,desc,cap,cursor),orderBy:(k,d)=>collection(path,filters,typeof k==="string"?k:"__name__",d==="desc",cap,cursor),limit:n=>collection(path,filters,order,desc,n,cursor),startAfter:c=>collection(path,filters,order,desc,cap,c),get:async()=>{
   const docs=[...data.keys()].filter(k=>k.startsWith(path+"/")&&!k.slice(path.length+1).includes("/")).map(snap).filter(s=>filters.every(([k,op,v])=>{const val=s.data()[k];return op==="=="?val===v:op==="in"?v.includes(val):op===">"?val>v:op==="<="?val<=v:false;})).sort((a,b)=>{const va=order==="__name__"||!order?a.id:a.data()[order],vb=order==="__name__"||!order?b.id:b.data()[order];return (va<vb?-1:va>vb?1:0)*(desc?-1:1);}).filter(s=>!cursor||s.id>cursor).slice(0,cap);return {docs,size:docs.length,empty:!docs.length};
  }};
 }
 return {data,collection,runTransaction:async fn=>{const writes=[];const tx={get:x=>x.get(),getAll:(...x)=>Promise.all(x.map(q=>q.get())),create:(r,d)=>writes.push(()=>{if(data.has(r.path))throw Error("exists");data.set(r.path,clone(d));}),set:(r,d)=>writes.push(()=>data.set(r.path,clone(d))),update:(r,d)=>writes.push(()=>data.set(r.path,{...data.get(r.path),...clone(d)}))};const result=await fn(tx);writes.forEach(x=>x());return result;}};
}
test("callable end-to-end: submit, private tracking, reject cross-school, verify, register exactly one TR; no pupil write",async()=>{
 const db=fakeDB(),a=api(db),set=(p,v)=>db.data.set(p,v);set("parentRequestConfig/main",cfg);set("schools/A",{name:"A"});set("schools/B",{name:"B",classes:[{cl:"IV"}]});set("settings/app",{session:"2026-27"});
 set("users/clerk",{active:true,role:"clerk",school:"A"});set("users/other",{active:true,role:"clerk",school:"B"});set("users/dq",{active:true,role:"hq",school:"ALL"});set("students/p",{name:"Pupil",admNo:"123",school:"A",cl:"IV",sec:"A",status:"On roll",gender:"b",cat:"Cat1"});
 const pub=(data)=>a.publicApi({data,rawRequest:{ip:"127.0.0.1"}}),staff=(uid,data)=>a.staffApi({auth:{uid},data});
 const secret="a".repeat(64),id=createHash("sha256").update("receipt:"+secret).digest("hex");
 const first=await pub({action:"submit",secret,...request});A.equal(first.status,"verification");A.equal(first.student,undefined);A.equal((await pub({action:"submit",secret,...request})).reference,first.reference);
 await A.rejects(pub({action:"track",secret:"b".repeat(64)}),{code:"not-found"});
 await A.rejects(staff("other",{action:"verify",id,revision:1,confirmed:true}),{code:"permission-denied"});
 await A.rejects(staff("clerk",{action:"registerTransfer",id,revision:1}),{code:"failed-precondition"});
 await staff("clerk",{action:"verify",id,revision:1,confirmed:true});A.equal((await pub({action:"track",secret})).status,"pending");
 const transfer=await staff("clerk",{action:"registerTransfer",id,revision:2,classLevel:"IV"});A.equal(transfer.transferId,"TR-0001");
 A.equal((await staff("clerk",{action:"registerTransfer",id,revision:2})).transferId,transfer.transferId);A.equal(db.data.get("tfrapps/TR-0001").status,"Pending");A.equal(db.data.get("students/p").status,"On roll");A.equal((await pub({action:"track",secret})).status,"transfer-registered");
});
test("complaint never reaches school queue; parent asks/answers securely; stale writes blocked",async()=>{
 const db=fakeDB(),a=api(db);db.data.set("parentRequestConfig/main",cfg);db.data.set("schools/A",{name:"A"});db.data.set("users/clerk",{role:"clerk",school:"A",active:true});db.data.set("users/dq",{role:"hq",school:"ALL",active:true});
 const pub=data=>a.publicApi({data,rawRequest:{ip:"127.0.0.1"}}),staff=(uid,data)=>a.staffApi({auth:{uid},data});
 const secret="c".repeat(64),id=createHash("sha256").update("receipt:"+secret).digest("hex");
 await pub({action:"submit",secret,school:"A",category:"complaint",parent:"Guardian",contact:"03001234567",message:"Confidential issue"});
 A.equal((await staff("clerk",{action:"list"})).rows.length,0);
 await A.rejects(staff("clerk",{action:"history",id}),{code:"permission-denied"});
 await staff("dq",{action:"ask",id,revision:1,reply:"Please describe the matter."});A.equal((await pub({action:"track",secret})).reply,"Please describe the matter.");
 await pub({action:"reply",secret,message:"Additional details"});await A.rejects(staff("dq",{action:"verify",id,revision:1,confirmed:true}),{code:"failed-precondition"});
 await staff("dq",{action:"verify",id,revision:3,confirmed:true});await staff("dq",{action:"advance",id,revision:4,note:"Reviewed",reply:"Your complaint was reviewed."});A.equal((await pub({action:"track",secret})).status,"completed");
});
