"use strict";
// Payment identifiers must be strings to preserve leading zeroes. Never invent bank numbers.
// Support the historical month/year/number tokens plus a four-digit year.
function renderReference(pattern, ym, bankNo) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(String(ym||"")) || !/^\d{3,20}$/.test(String(bankNo||""))) return "";
  const p=String(pattern||"").replace(/\s+/g,"");
  if(!p.includes("{NO}") || !/^(?:\d|\{(?:MM|YY|YYYY|NO)\})+$/.test(p)) return "";
  const value=p.replace(/\{YYYY\}/g,ym.slice(0,4)).replace(/\{MM\}/g,ym.slice(5)).replace(/\{YY\}/g,ym.slice(2,4)).replace(/\{NO\}/g,String(bankNo));
  return /^\d{3,64}$/.test(value)?value:"";
}
function billRefs(layout,school,code,ym,bankNo){
  const cfg=layout.sch?.[code]||{}, cms=renderReference(cfg.cms||layout.cms,ym,bankNo), one=renderReference(cfg.p,ym,bankNo);
  return {schoolName:String(cfg.t||school?.name||code),cms,one,confirmed:cfg.confirmed==="yes"&&!!cms&&!!one,style:cfg.style==="modern"?"modern":"classic",hideZero:String(cfg.zero||"hide")==="hide"};
}
module.exports={renderReference,billRefs};
