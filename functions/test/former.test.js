"use strict";
const test=require("node:test"),A=require("node:assert/strict"),F=require("../former-model");
const day="2026-12-20",settings={actions:[{code:"CUSTOM",kind:"out"}]};
const s=(id,status,extra={})=>({id,school:"A",name:id,admNo:id,cl:"IV",sec:"A",status,leftDate:day,...extra});
const t=(id,studentId,action,extra={})=>({id,school:"A",studentId,action,eff:day,status:"ok",...extra});
const build=(students,transactions=[],discipline=[],certificates=[])=>F.formerRegister({students,transactions,discipline,certificates,settings,schoolCodes:["A","B"],from:"2026-01-01",to:"2026-12-31"});
test("permanent withdrawal, passed out, expulsion and transfer classification with legacy dates",()=>{
 const r=build([s("left","Left"),s("passed","Passed out"),s("expelled","Expelled"),s("internal","Transferred out"),s("external","Transferred out"),s("unknown","Transferred out"),s("undated","Left",{leftDate:""}),s("void","Left",{leftReason:"Admission entry reversed"})],
 [t("x","expelled","WD",{exitKind:"Expelled"}),t("i","internal","APEI_OUT",{toSchool:"B"}),t("e","external","APEI_OUT",{toSchool:"__other",ext:"Other"}),t("u","unknown","APEI_OUT",{toSchool:"UNKNOWN"}),t("pending","left","WD",{status:"pending"})]);
 const m=Object.fromEntries(r.rows.map(x=>[x.studentId,x]));
 A.equal(m.internal.status,"Internal transfer");A.equal(m.internal.eligible,false);A.equal(m.external.status,"External transfer");A.equal(m.external.eligible,true);A.equal(m.unknown.status,"Transfer destination unverified");A.equal(m.expelled.status,"Expelled");A.equal(m.void.status,"Admission reversed");A.equal(m.undated.eligible,false);A.equal(r.unknownDates,1);
 A.equal(r.events.filter(x=>F.permanent(x.status)).length,4);A.equal(r.totals[0].expelled,1);A.equal(r.totals[0].unverified,1);A.equal(r.totals[0].internal,1);
});
test("active suspension remains on roll; reinstatement and later withdrawal remain historical",()=>{
 const D=[{studentId:"s",school:"A",events:[{kind:"suspend",date:day,id:"d1",reason:"Synthetic"}]},{studentId:"r",school:"A",events:[{kind:"suspend",date:"2026-12-10",id:"d2"},{kind:"reinstate",date:day,id:"d3"}]},{studentId:"readmitted",school:"A",events:[{kind:"suspend",date:"2026-12-10",id:"d4"}]}];
 const r=build([s("s","On roll"),s("r","On roll"),s("readmitted","On roll")],[t("out","readmitted","CUSTOM")],D);
 A.deepEqual(r.rows.map(x=>x.studentId),["s"]);A.equal(r.rows[0].onRoll,true);A.equal(r.rows[0].eligible,false);A.equal(r.totals[0].suspended,3);A.equal(r.totals[0].reinstated,1);A.equal(r.totals[0].withdrawn,1);
});
test("effective day takes precedence; Pakistan date boundary; rejected and void events excluded",()=>{
 A.equal(F.movementDay({eff:"2026-12-19",atMs:Date.parse("2026-12-20T23:15Z")}),"2026-12-19");A.equal(F.movementDay({atMs:Date.parse("2026-12-20T23:15Z")}),"2026-12-21");A.equal(F.movementDay({}),"");
 const r=build([s("x","On roll")],[t("x1","x","WD",{status:"void"}),t("x2","x","WD",{status:"rejected"}),t("x3","x","WD",{eff:"2025-12-31"})]);A.equal(r.events.length,0);
});
