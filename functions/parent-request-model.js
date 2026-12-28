"use strict";
const C=require("./core");
const ROLES=["clerk","principal","head","teacher","regional","hq","superadmin"];
const TRANSFERS=["intra-transfer","inter-transfer"];
const defs=[
["intra-transfer","Transfer within APEI","clerk",5],["inter-transfer","Inter-APEI transfer","clerk",5],
["admission","New admission","clerk",3],["leave","Leave application","teacher,head",1],
["fee-concession","Fee concession","principal",3],["character","Character certificate","clerk",2],
["slc","School leaving certificate","clerk",2],["correction","Correction of student record","clerk",3],
["complaint","Complaint against school","hq",7,true],["staff-complaint","Complaint against staff","hq",7,true],
["fee-complaint","Fee-related complaint","hq",7,true],["appointment","Appointment with Principal","principal",2],
["academic","Academic concern","head",3],["exam","Examination-related request","head",3],
["transport","Transport-related request","principal",3],["general","General application","clerk",3]];
const defaults=()=>defs.map(([id,label,path,days,confidential])=>({id,label,route:path.split(","),days,confidential:!!confidential,active:true,required:[],schools:[]}));
const str=(v,n)=>typeof v==="string"?v.trim().slice(0,n):"";
const norm=(v)=>str(v,200).normalize("NFKC").toLowerCase().replace(/\s+/g," ");
const key=v=>typeof v==="string"&&/^[a-z0-9][a-z0-9-]{0,49}$/.test(v);
const check=(v,m)=>{if(!v)throw Error(m);};
const roleOf=u=>u?.role==="principal"&&C.isHead(u)?"head":u?.role==="viewer"&&["rd","da","depAcademic","depAdmin"].includes(u.regionalPost||u.hrRole)?"regional":u?.role;
const top=u=>["hq","superadmin"].includes(roleOf(u));
const terminal=r=>["completed","rejected","withdrawn"].includes(r.status);
function config(raw={}){
 const cats=Array.isArray(raw.categories)?raw.categories:defaults();
 const categories=cats.slice(0,80).map(c=>{
   check(key(c.id)&&str(c.label,80),"Invalid category ID or label.");
   const confidential=c.confidential===true||["complaint","staff-complaint","fee-complaint"].includes(c.id);
   const transfer=TRANSFERS.includes(c.id);
   const route=confidential?["hq"]:transfer?["clerk"]:c.route;
   check(Array.isArray(route)&&route.length>=1&&route.length<=5&&route.every(x=>ROLES.includes(x))&&new Set(route).size===route.length,"Invalid approval chain.");
   const required=Array.isArray(c.required)?c.required:[];check(required.length<=8&&required.every(x=>typeof x==="string"&&x.trim().length>0&&x.length<=80)&&new Set(required).size===required.length,"Invalid additional required fields.");
   return {id:c.id,label:str(c.label,80),route,days:C.int(c.days,1,60,3),active:c.active!==false,confidential,required,schools:Array.isArray(c.schools)?[...new Set(c.schools.filter(C.idOK))].slice(0,200):[]};
 });
 check(new Set(categories.map(c=>c.id)).size===categories.length,"Duplicate category IDs.");
 const schools=Array.isArray(raw.schools)?[...new Set(raw.schools.filter(C.idOK))].slice(0,200):[];
 const regional={};for(const k of ["rd","da","depAcademic","depAdmin"])regional[k]=Array.isArray(raw.regional?.[k])?[...new Set(raw.regional[k].filter(s=>schools.includes(s)))]:[];
 return {enabled:raw.enabled===true,categories,schools,regional,ai:raw.ai===true,policy:str(raw.policy,12000),model:str(raw.model,80)||"gemini-2.5-flash"};
}
function categoryFor(cfg,id,school){return cfg.categories.find(c=>c.id===id&&c.active&&(!c.schools.length||c.schools.includes(school)));}
function parse(cfg,d){
 const school=str(d.school,180),category=categoryFor(cfg,d.category,school);
 check(cfg.enabled&&cfg.schools.includes(school)&&category,"Request category or school is not available.");
 const input={school,category:category.id,parent:str(d.parent,120),contact:C.normPhone(d.contact),student:str(d.student,120),admNo:str(d.admNo,80),className:str(d.className,50),section:str(d.section,30),message:str(d.message,4000),destination:str(d.destination,180),externalSchool:str(d.externalSchool,180),language:["en","ur","ps","roman"].includes(d.language)?d.language:"en",extra:{}};
 check(input.parent&&input.contact&&input.message.length>=5,"Enter your name, valid mobile number and request details.");
 if(category.route.some(x=>["teacher","head"].includes(x)))check(input.student&&input.admNo,"Enter pupil name and admission number for this class-specific request.");
 if(TRANSFERS.includes(category.id)){
   check(input.student&&input.admNo&&input.className,"Transfer requires pupil, admission number and class.");
   check(cfg.schools.includes(input.destination)&&(input.destination!==school||category.id==="inter-transfer"&&input.externalSchool&&input.destination===school),"Select a different destination school, or an external originating APEI and receiving school.");
   if(input.externalSchool)check(category.id==="inter-transfer"&&input.destination===school,"For external APEI select the receiving school as both listed schools.");
 }
 category.required.forEach((label,i)=>{const v=str(d.extra?.[i],500);check(v,"Complete required field: "+label);input.extra["f"+i]={label,value:v};});
 return {input,category};
}
function scoped(u,r,cfg){
 if(!Array.isArray(r?.route)||!Number.isInteger(r.stage)||r.stage<0||r.stage>=r.route.length||!r.route.every(x=>ROLES.includes(x)))return false;
 if(top(u))return true;
 if(r.confidential)return false;
 const role=roleOf(u);
 if(role==="regional")return (cfg.regional[u.regionalPost||u.hrRole]||[]).includes(r.school);
 if(u.school!==r.school)return false;
 if(role==="principal")return true;
 if(role==="clerk")return r.status==="verification"||r.status==="needs-information"&&r.resumeStatus==="verification"||r.route.includes("clerk")||r.escalatedTo==="clerk";
 return r.verified===true&&!!r.studentId&&!!r.className&&!!r.section&&C.scoped(u,r.school,r.className,r.section);
}
function actor(u,r,cfg){
 if(!scoped(u,r,cfg)||terminal(r)||r.status==="transfer-registered")return false;
 const role=roleOf(u);
 if(r.status==="verification")return top(u)||(!r.confidential&&(["clerk","principal"].includes(role)||r.escalatedTo===role));
 if(r.status==="needs-information")return false;
 return role===r.route[r.stage] || role===(r.escalatedTo||"");
}
function deadline(t,days){const d=new Date(t);while(days>0){d.setUTCDate(d.getUTCDate()+1);if(![0,6].includes(d.getUTCDay()))days--;}return +d;}
const escalation={teacher:"head",head:"principal",clerk:"principal",principal:"regional",regional:"hq",hq:"superadmin"};
function nextEscalation(r){return escalation[r.escalatedTo||r.route[r.stage]]||"";}
module.exports={ROLES,TRANSFERS,defaults,config,parse,categoryFor,roleOf,top,scoped,actor,terminal,deadline,nextEscalation,norm,str};
