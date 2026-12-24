"use strict";
const PDFDocument=require("pdfkit");
const money=v=>Number(v||0).toLocaleString("en-PK",{minimumFractionDigits:2,maximumFractionDigits:2});
const safe=v=>String(v??"");
function pdfBuffer(i,{format,preview=false}={}){
 return new Promise((resolve,reject)=>{
  const doc=new PDFDocument({size:"A4",margin:30,autoFirstPage:false,info:{Title:"Monthly fee bill — "+i.ym}}),chunks=[];
  doc.on("data",x=>chunks.push(x));doc.on("end",()=>resolve(Buffer.concat(chunks)));doc.on("error",reject);
  const style=format||(i.style==="modern"?"modern":"classic-parent"),classic=style==="classic-three",single=!classic,modern=style==="modern";
  const W=535,H=782,top=30,bottom=812,navy="#163B55",dark="#1B2733",muted="#536675",line="#D8E3E9",bg="#F1F5F7";
  const copies=classic?["BANK","OFFICE","PARENTS"]:["PARENT COPY"];
  const rows=(i.lines||[]).filter(r=>!modern||i.hideZero===false||Number(r.amount)!==0);
  const cols=classic?copies.length:1,gap=classic?8:0,w=(W-gap*(cols-1))/cols;
  const xFor=k=>30+(w+gap)*k,pad=classic?7:15,inner=w-2*pad,font=classic?8.2:10.2;
  function text(t,x,y,width,opts={}){const {size=font,bold=false,color=dark,align="left",...o}=opts;doc.font(bold?"Helvetica-Bold":"Helvetica").fontSize(size).fillColor(color);doc.text(safe(t),x,y,{width,align,lineGap:1,...o});return Math.max(size+2,doc.heightOfString(safe(t),{width,lineGap:1,...o}));}
  function height(t,width,size=font,bold=false){doc.font(bold?"Helvetica-Bold":"Helvetica").fontSize(size);return Math.max(size+2,doc.heightOfString(safe(t),{width,lineGap:1}));}
  function lineY(x,y,width){doc.moveTo(x,y).lineTo(x+width,y).strokeColor(line).lineWidth(.65).stroke();}
  function pair(x,y,label,value,labelWidth=inner*.52){const a=height(label,labelWidth-3),b=height(value,inner-labelWidth-3);text(label,x,y,labelWidth-3,{color:muted});text(value,x+labelWidth,y,inner-labelWidth-3,{bold:true,align:"right"});return y+Math.max(a,b)+3;}
  function header(k,part){
   const x=xFor(k),X=x+pad;let y=top+pad;
   if(classic)doc.rect(x,top,w,H).lineWidth(.8).strokeColor("#334155").stroke();
   else{doc.rect(x,top,w,6).fill(navy);y+=9;}
   if(preview){text("SAMPLE - NOT PAYABLE",X,y,inner,{bold:true,color:"#A33A24",size:classic?8:10,align:"center"});y+=classic?13:16;}
   y+=text(i.schoolName,X,y,inner,{bold:true,size:classic?11:24,color:navy,align:classic?"center":"left"})+4;
   y+=text("MONTHLY FEE BILL  |  "+copies[k],X,y,inner,{bold:true,size:classic?7.8:11,color:muted,align:classic?"center":"left"})+4;
   if(part>1)y+=text("CONTINUED - page "+part,X,y,inner,{size:font,color:muted})+2;
   lineY(X,y,inner);y+=7;
   if(classic){y=pair(X,y,"Bill month",i.ym);y=pair(X,y,"Issue date",i.iss);y=pair(X,y,"Due date",i.due);y=pair(X,y,"Valid until",i.val);y=pair(X,y,"Admission no",i.adm);y=pair(X,y,"Class / section",i.cl+" / "+i.sec);y=pair(X,y,"Student",i.name);y=pair(X,y,"Father / guardian",i.father);y=pair(X,y,"Category",i.category||"-");}
   else{
    const boxW=(inner-12)/2,boxX=X+boxW+12,tw=boxW-18;
    const studentRows=[[i.name,12,true],["Father / guardian: "+i.father,font,false],["Admission no: "+i.adm,font,false],["Class / section: "+i.cl+" / "+i.sec,font,false],["Category: "+(i.category||"-"),font,false]];
    const billRows=[["Bill month",i.ym],["Issue date",i.iss],["Due date",i.due],["Valid until",i.val]];
    const studentH=23+studentRows.reduce((n,[v,z,b])=>n+height(v,tw,z,b)+3,0)+8,billH=23+billRows.reduce((n,[l,v])=>n+height(l+": "+v,tw,font,l==="Due date")+5,0)+8,boxH=Math.max(110,studentH,billH);
    doc.rect(X,y,boxW,boxH).fill(bg);doc.rect(boxX,y,boxW,boxH).fill(bg);text("STUDENT DETAILS",X+9,y+8,tw,{bold:true,size:9,color:muted});
    let a=y+23;for(const [v,z,b] of studentRows)a+=text(v,X+9,a,tw,{bold:b,size:z})+3;
    text("BILL DETAILS",boxX+9,y+8,tw,{bold:true,size:9,color:muted});let b=y+23;for(const [l,v] of billRows)b+=text(l+": "+v,boxX+9,b,tw,{bold:l==="Due date"})+5;y+=boxH+10;
   }
   lineY(X,y,inner);y+=6;
   for(const [label,val] of [["CMS INVOICE ID",i.cms],["1BILL CONSUMER / INVOICE ID",i.one]]){y+=text(label,X,y,inner,{size:classic?7:9,color:muted,bold:true})+1;y+=text(val||"Not assigned",X,y,inner,{size:classic?9:12,bold:true,color:navy})+4;}
   if(!preview&&(!i.refsConfirmed||i.bankRegistered!==true))y+=text("Verify bank registration and payable amount with the school before payment.",X,y,inner,{size:classic?7.2:9,color:"#8D4B15"})+4;
   doc.rect(X,y,inner,classic?15:22).fill(navy);text("Fee description",X+3,y+3,inner*.65,{bold:true,color:"#FFFFFF",size:classic?7.5:10});text("PKR",X+inner*.65,y+3,inner*.35-3,{bold:true,color:"#FFFFFF",align:"right",size:classic?7.5:10});return y+(classic?15:22);
  }
  function rowHeight(r){return Math.max(height(r.label,inner*.61-6,font),height(money(r.amount),inner*.39-6,font))+7;}
  function totalHeight(){let h=0;for(const r of [["Total fee",money(i.t)],["Arrears",money(i.a)],["GRAND TOTAL",money(i.g)]])h+=Math.max(height(r[0],inner*.48-4,font,true),height(r[1],inner*.52-4,font,true))+8;return h+9;}
  function footText(k){const steps=classic&&k<2?i.billInstructions:i.instructions;return [i.remarks?"Remarks: "+i.remarks:"",i.bank||"",steps||"", "This is a fee bill, not a receipt."].filter(Boolean).join("\n");}
  function footerHeight(k){return height(footText(k),inner,classic?7.1:9)+15;}
  let pos=0,part=1;
  while(true){
   doc.addPage();const starts=copies.map((_,k)=>header(k,part));let y=Math.max(...starts),consumed=0;
   const reserve=totalHeight()+Math.max(...copies.map((_,k)=>footerHeight(k)));
   // Keep all rows. If a long custom list cannot fit, continue with the same header.
   while(pos<rows.length){const rh=rowHeight(rows[pos]),last=pos===rows.length-1;if(y+rh+(last?reserve:24)>bottom-10)break;const r=rows[pos];for(let k=0;k<cols;k++){const X=xFor(k)+pad;if((pos%2)===0)doc.rect(X,y,inner,rh).fill(bg);text(r.label,X+3,y+3,inner*.61-6);text(money(r.amount),X+inner*.61,y+3,inner*.39-3,{align:"right"});lineY(X,y+rh,inner);}y+=rh;pos++;consumed++;}
   if(pos===rows.length&&y+reserve<=bottom-10){
     for(let k=0;k<cols;k++){const X=xFor(k)+pad;let z=y+6;z=pair(X,z,"Total fee",money(i.t),inner*.48);z=pair(X,z,"Arrears",money(i.a),inner*.48);const ht=Math.max(height("GRAND TOTAL",inner*.48-5,font,true),height(money(i.g),inner*.52-5,font,true))+8;doc.rect(X,z,inner,ht).fill(navy);text("GRAND TOTAL",X+3,z+3,inner*.48-4,{bold:true,color:"#FFFFFF"});text(money(i.g),X+inner*.48,z+3,inner*.52-3,{bold:true,color:"#FFFFFF",align:"right"});z+=ht+9;lineY(X,z,inner);z+=6;text(footText(k),X,z,inner,{size:classic?7.1:9,color:muted});}
     break;
   }
   if(!consumed&&pos<rows.length){reject(Error("Fee description or PDF footer too long to fit safely."));doc.end();return;}
   if(!consumed&&pos===rows.length){reject(Error("Fee bill footer cannot fit safely."));doc.end();return;}
   for(let k=0;k<cols;k++)text("CONTINUED - total on final page",xFor(k)+pad,y+5,inner,{bold:true,color:muted,size:classic?7.6:10});part++;
  }
  doc.end();
 });
}
module.exports={pdfBuffer};
