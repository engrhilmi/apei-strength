"use strict";
// A register is a view over existing students and approved movements, not a new student database.
const C=require("./core");
const statusLabels=["Left","Passed out","Expelled","External transfer","Internal transfer","Transfer destination unverified","Suspended","Admission reversed"];
const kindOf=(t,settings)=>settings.actions?.find(a=>a.code===t.action)?.kind||({WD:"out",SOS:"out",APEI_OUT:"apei_out"}[t.action]||"");
function movementDay(t){if(C.dayOK(t.eff))return t.eff;if(C.dayOK(t.day))return t.day;const ms=Number(t.effMs||t.atMs||t.at?.toMillis?.()||t.at);return Number.isFinite(ms)&&ms>0?C.localDay(new Date(ms)):"";}
function transferKind(t,codes){if(t.toSchool==="__other")return "External transfer";if(t.toSchool&&codes.has(t.toSchool))return "Internal transfer";return t.ext&&!t.toSchool?"External transfer":"Transfer destination unverified";}
function transferFromReason(reason,codes){const r=String(reason||"");for(const code of codes)if(r.includes("→ "+code+" ")||r.endsWith("→ "+code)||r.startsWith("Moved up to "+code+" "))return "Internal transfer";return "Transfer destination unverified";}
function movementKind(t,settings,codes){const k=kindOf(t,settings);if(k==="apei_out")return transferKind(t,codes);if(k==="out")return t.exitKind==="Expelled"?"Expelled":"Left";return null;}
function studentStatus(s,moves,codes,discipline){
 if(s.status==="On roll"){const e=discipline?.events?.at(-1);return e?.kind==="suspend"&&!moves.some(t=>t.studentId===s.id&&movementDay(t)>=e.date)?"Suspended":null;}
 if(s.status==="Suspended")return "Suspended";
 if(s.status==="Transferred out"){
  const t=moves.filter(t=>t.studentId===s.id&&t.status==="ok"&&(!s.leftDate||movementDay(t)===s.leftDate)&&["Internal transfer","External transfer","Transfer destination unverified"].includes(t._kind)).sort((a,b)=>movementDay(b).localeCompare(movementDay(a)))[0];
  return t? t._kind:transferFromReason(s.leftReason,codes);
 }
 if(s.status==="Left"&&/admission entry reversed/i.test(s.leftReason||""))return "Admission reversed";
 return s.status==="Left"||s.status==="Passed out"||s.status==="Expelled"?s.status:null;
}
const permanent=k=>["Left","Passed out","Expelled","External transfer"].includes(k);
function formerRegister({students,transactions,discipline,certificates,settings={},schoolCodes,from,to}){
 const codes=new Set(schoolCodes),byDisc=new Map(discipline.map(e=>[e.studentId,e])),byStudent=new Map(students.map(s=>[s.id,s])),moves=transactions.filter(t=>t.status==="ok").map(t=>({...t,_kind:movementKind(t,settings,codes)})).filter(t=>t._kind);
 const rows=[],events=[];
 const presentInPeriod=d=>C.dayOK(d)&&d>=from&&d<=to;
 const basic=(s,k,date,reason)=>({studentId:s.id,school:s.school,name:s.name||"",adm:s.admNo||"",cl:s.cl||"",sec:s.sec||"",status:k,date:date||"",reason:reason||"",admDate:s.admDate||"",onRoll:s.status==="On roll"});
 for(const s of students){
  const dis=byDisc.get(s.id),k=studentStatus(s,moves,codes,dis);if(!k)continue;
  const last=dis?.events?.at(-1), date=k==="Suspended"?last?.date||s.leftDate:s.leftDate;
  const r={...basic(s,k,date,k==="Suspended"?last?.reason||s.leftReason:s.leftReason),eligible:permanent(k)&&C.dayOK(date)&&(!C.dayOK(s.admDate)||date>=s.admDate)&&!!s.admNo&&!!s.name,plannedReturn:k==="Suspended"?last?.plannedReturn||"":"",discipline:dis?.events||[]};
  rows.push(r);
  // Promotions / legacy records without an approved movement: include only known dates, never fabricate an exit date.
  const linked=moves.some(t=>t.studentId===s.id&&movementDay(t)===date);
  if(!linked&&presentInPeriod(date)&&permanent(k))events.push({...basic(s,k,date,s.leftReason),source:"Student record (no linked movement)",eventId:"record:"+s.id+":"+date});
 }
 for(const t of moves){const date=movementDay(t);if(!presentInPeriod(date))continue;const s=byStudent.get(t.studentId);events.push({studentId:t.studentId||"",school:t.school,name:t.name||s?.name||"",adm:t.admNo||s?.admNo||"",cl:t.cl||"",sec:t.sec||"",status:t._kind,date,reason:t.remarks||t.ext||"",source:"Approved movement",eventId:t.id});}
 for(const d of discipline){const s=byStudent.get(d.studentId);for(const e of d.events||[])if(presentInPeriod(e.date))events.push({studentId:d.studentId,school:d.school,name:e.name||s?.name||"",adm:e.adm||s?.admNo||"",cl:e.cl||s?.cl||"",sec:e.sec||s?.sec||"",status:e.kind==="suspend"?"Suspended":"Reinstated",date:e.date,reason:e.reason||"",source:"Disciplinary record",eventId:e.id});}
 rows.sort((a,b)=>String(b.date).localeCompare(String(a.date))||a.name.localeCompare(b.name));events.sort((a,b)=>b.date.localeCompare(a.date)||a.school.localeCompare(b.school)||a.name.localeCompare(b.name));
 const totals={};for(const e of events){const k=e.date.slice(0,7)+"|"+e.school;const x=totals[k]||={month:e.date.slice(0,7),school:e.school,withdrawn:0,passed:0,expelled:0,external:0,internal:0,unverified:0,suspended:0,reinstated:0};const key={"Left":"withdrawn","Passed out":"passed","Expelled":"expelled","External transfer":"external","Internal transfer":"internal","Transfer destination unverified":"unverified","Suspended":"suspended","Reinstated":"reinstated"}[e.status];if(key)x[key]++;}
 return {rows,events,totals:Object.values(totals).sort((a,b)=>a.month.localeCompare(b.month)||a.school.localeCompare(b.school)),certificates:certificates.sort((a,b)=>String(b.issuedDate||"").localeCompare(String(a.issuedDate||""))||String(b.number||"").localeCompare(String(a.number||""))),unknownDates:rows.filter(r=>permanent(r.status)&&!C.dayOK(r.date)).length};
}
module.exports={formerRegister,studentStatus,movementKind,movementDay,permanent,statusLabels};
