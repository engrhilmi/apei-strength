"use strict";
const test=require("node:test"),a=require("node:assert/strict"),C=require("../core"),{feeModel}=require("../fee-model");
const school={id:"A",name:"School A",classes:[{cl:"IV",secs:[{s:"A"},{s:"B"}]}]};
const students=[{id:"one",school:"A",cl:"IV",sec:"A",status:"On roll"},{id:"two",school:"A",cl:"IV",sec:"B",status:"On roll"}];
const teachers=[{id:"t1",active:true,role:"teacher",school:"A",tcl:"IV",tsec:"A",name:"Same Name"},{id:"t2",active:true,role:"teacher",school:"A",tcl:"IV",tsec:"B",name:"Same Name"}];
const head={active:true,role:"principal",headMode:true,headSchool:"A",school:"A",headSections:["IV|A"]},teacher={...teachers[0]};
const d={school:"A",cl:"IV",sec:"A",day:"2026-12-24",ym:"2026-12",byUid:"t1",by:"Same Name",a:["one"],l:[],n:1,p:0,atMs:1};
const base={school,students,teachers,attendance:[d],settings:{weekend:[0,6]},events:[]};
test("dates and Pakistan date boundary",()=>{a.equal(C.localDay(new Date("2026-12-23T19:00Z")),"2026-12-24");a.equal(C.monthEnd("2024-02"),"2024-02-29");a.equal(C.priorMonth("2027-01"),"2026-12");a.equal(C.dayOK("2026-02-30"),false);});
test("exact role scope fails closed; head cannot open unrelated school or section / finance",()=>{a.equal(C.scoped(head,"A","IV","A"),true);a.equal(C.scoped(head,"A","IV","B"),false);a.equal(C.scoped(head,"B","IV","A"),false);a.equal(C.scoped({...head,headSections:[]},"A","IV","A"),false);a.equal(C.finance(head,"A"),false);a.equal(C.scoped(teacher,"A","IV","A"),true);a.equal(C.finance(teacher,"A"),false);});
test("daily marks distinguish identity even with duplicate names; report filtered by exact scope",()=>{const r=C.dailyReport({...base,day:d.day});a.equal(r.rows[0].teachers[0].uid,"t1");a.equal(r.rows[0].teachers[0].personal,true);a.equal(r.rows[1].teachers[0].uid,"t2");a.equal(r.rows[1].marked,false);a.equal(r.rows[1].required,true);a.equal(C.filterReport(head,r).rows.length,1);a.equal(C.filterReport(teacher,r).rows.length,1);a.equal(C.isAbsence(students[0],d,"one"),true);a.equal(C.isAbsence({...students[0],sec:"B"},d,"one"),false);});
test("approved calendar overrides weekends; no required teacher marking on holiday",()=>{const h=C.dailyReport({...base,events:[{status:"approved",type:"hol",school:"ALL",from:d.day,to:d.day,title:"Holiday"}],day:d.day});a.equal(h.rows[1].required,false);a.equal(h.off,"Holiday");a.equal(C.holiday(base.settings,[{status:"approved",type:"workday",school:"A",from:"2026-12-26",to:"2026-12-26"}],"A","2026-12-26"),"");});
test("monthly deduplicates source records and uses historical strength not section count",()=>{const r=C.monthlyReport({...base,attendance:[d,{...d,a:[],p:1,atMs:2}],month:d.ym,snapshot:{str:78,n:2,auth:90}});a.equal(r.rows[0].marked,1);a.equal(r.rows[0].present,1);a.equal(r.monthEnd.strength,78);a.equal(r.monthEnd.authorised,90);a.equal(r.rows[0].teacherRefs[0].uid,"t1");a.equal(C.filterReport(head,r).fees,undefined);});
test("stable transferred student history flags duplicate same-day marks",()=>{const cells=[{...d,kind:"A",source:"old"},{...d,school:"B",cl:"V",sec:"C",kind:"P",source:"new",atMs:5}];const r=C.distinctByDay(cells,{school:"B",cl:"V",sec:"C"});a.equal(r.length,1);a.equal(r[0].kind,"P");a.equal(r[0].multiple,true);});
const invoice={studentId:"one",school:"A",ym:d.ym,g:1000,a:0,revision:"r1"};
test("legacy payment and arrears do not trigger a guessed outstanding amount",()=>{const p={id:"p",studentId:undefined,stuId:"one",school:"A",months:"Oct-Nov",amount:100};const b=C.balance(invoice,[p]);a.equal(b.known,false);const confirmed={revision:"r1",fingerprint:b.fingerprint,outstanding:500};a.equal(C.balance(invoice,[p],confirmed).outstanding,500);a.equal(C.balance(invoice,[{...p,amount:200}],confirmed).known,false);a.equal(C.balance({...invoice,a:200},[]).known,false);a.equal(C.balance(invoice,[{...p,billMonth:d.ym}]).outstanding,900);});
test("exact contact consent, Pakistan phone normalisation and duplicate delivery keys",()=>{const c={active:true,verified:true,email:" Parent@EXAMPLE.com ",phone:"0300-1234567",emailConsent:true,smsConsent:true,whatsappConsent:false};a.deepEqual(C.deliveryChannels(c),[{channel:"email",destination:"parent@example.com"},{channel:"sms",destination:"+923001234567"}]);a.equal(C.deliveryChannels({...c,verified:false}).length,0);a.equal(C.deliveryId("absence","one","sms","+923001234567"),C.deliveryId("absence","one","sms","+923001234567"));a.notEqual(C.deliveryId("absence","one","sms","+923001234567"),C.deliveryId("absence","two","sms","+923001234567"));});
test("invoice projection preserves frozen identifiers and line totals",()=>{const i=C.invoiceFrom({id:"source",school:"A",cl:"IV",sec:"A",ym:d.ym,iss:"2026-12-01",due:"2026-12-15"},{no:"123",n:"Test Child",adm:"007",L:[{k:"Tuition",v:1000}],t:1000,a:100,g:1100},"one",school,{cms:"{YY}{MM}{NO}",sch:{A:{p:"99{NO}"}},bank:"Bank"});a.equal(i.cms,"2612123");a.equal(i.one,"99123");a.equal(i.g,1100);a.equal(i.lines[0].amount,1000);a.equal(i.adm,"007");a.equal(i.id,C.hash("invoice","source","one"));});
test("explicitly enabled config only, sensible bounds",()=>{a.equal(C.config({}).enabled,false);a.equal(C.config({enabled:true,cutoff:99}).cutoff,14);a.equal(C.config({reminders:"true"}).reminders,false);});

const {renderReference,billRefs}=require("../bill-reference"),{pdfBuffer}=require("../bill-pdf");
test("bank references preserve zeros, validate exact tokens and require each school to confirm",()=>{
 a.equal(renderReference("{MM}{YY}{NO}","2026-11","000123"),"1126000123");
 a.equal(renderReference("001{YYYY}{NO}","2026-11","000123"),"0012026000123");
 for(const p of ["{BAD}{NO}","012345","{NO}x","{NO}{MM}#"])a.equal(renderReference(p,"2026-11","000123"),"");
 a.equal(renderReference("{NO}","2026-13","000123"),"");a.equal(renderReference("{NO}","2026-11",""),"");
 const layout={cms:"{MM}{YY}{NO}",sch:{A:{cms:"{YY}{MM}{NO}",p:"012{NO}",confirmed:"yes",style:"modern"}}},r=billRefs(layout,school,"A","2026-11","000123");
 a.deepEqual(r,{schoolName:"School A",cms:"2611000123",one:"012000123",confirmed:true,style:"modern",hideZero:true});
 a.equal(billRefs(layout,school,"B","2026-11","000123").confirmed,false);
 const f=C.invoiceFrom({id:"source",school:"A",ym:"2026-11"}, {refs:r,no:"000123",L:[],g:50},"one",school,{cms:"999{NO}",sch:{A:{p:"888{NO}"}}});
 a.equal(f.cms,r.cms);a.equal(f.one,r.one);a.equal(f.refsConfirmed,true);
});
test("scoped custom rows honor student, exact section, class, school, all schools and approval",()=>{
 const kids=[{...students[0],cat:"Civilian"},{...students[1],cat:"Civilian"},{...students[0],id:"three",cl:"V",cat:"Civilian"},{...students[0],id:"four",school:"B",cat:"Civilian"}],schools={A:{...school,grp:"APSACS",classes:[...school.classes,{cl:"V",secs:[{s:"A"}]}]},B:{...school,id:"B",grp:"APSACS"}};
 const base={st:"ok",from:"2026-11",to:"2026-11",mode:"add",s:1,amt:100},charges=[{...base,school:"A",ids:["one"],n:"Individual"},{...base,school:"A",cls:["IV"],sec:"A",n:"Section"},{...base,school:"A",cls:["IV"],n:"Class"},{...base,school:"A",n:"School"},{...base,school:"ALL",n:"All"},{...base,school:"A",n:"Pending",st:"pending"},{...base,school:"A",n:"Deduction",s:-1}];
 const model=feeModel({fee:{cmap:{Civilian:"C"}}},schools,{chg:charges,no:{},isNew:new Set()});
 const names=s=>model.bill(s,"2026-11").L.filter(x=>!x.h).map(x=>x.k);
 a.deepEqual(names(kids[0]),["Individual","Section","Class","School","All","Deduction"]);
 a.deepEqual(names(kids[1]),["Class","School","All","Deduction"]);a.deepEqual(names(kids[2]),["School","All","Deduction"]);a.deepEqual(names(kids[3]),["All"]);
 a.equal(model.bill(kids[0],"2026-12").L.filter(x=>!x.h).length,0);a.equal(model.bill(kids[0],"2026-11").L.find(x=>x.k==="Deduction").v,-100);
});
test("both PDF layouts emit valid PDFs with custom rows and long lists safely continued",async()=>{
 const f={schoolName:"Synthetic School",ym:"2026-11",cl:"IV",sec:"A",name:"Example Student",father:"Example Guardian",lines:Array.from({length:70},(_,n)=>({label:"Custom row "+(n+1),amount:100})),t:7000,a:0,g:7000};
 for(const format of ["classic-three","modern"]){const b=await pdfBuffer(f,{format,preview:true});a.equal(b.subarray(0,4).toString(),"%PDF");a.ok(b.length>2000);}
});
