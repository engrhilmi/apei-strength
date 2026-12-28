import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, collection, getDoc, getDocs, query, where, setDoc, updateDoc, deleteDoc, deleteField, increment, arrayUnion, serverTimestamp, writeBatch, runTransaction, FieldPath } from 'firebase/firestore';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const te = await initializeTestEnvironment({projectId:'demo-sp',firestore:{rules:readFileSync('firestore.rules','utf8'),host:'127.0.0.1',port:8080}});
const clients={};
for(const uid of ['sa','hq','source','receiver','third','principal','teacher','viewer','locked']) clients[uid]=te.authenticatedContext(uid,{firebase:{sign_in_provider:'password'}}).firestore();
clients.anon=te.unauthenticatedContext().firestore();
const {sa,hq,source,receiver,third,principal,teacher,viewer,locked,anon}=clients;
const ref=(db,col,id)=>doc(db,col,id);
const read=(db,c,i)=>getDoc(ref(db,c,i));
const put=(db,c,i,d)=>setDoc(ref(db,c,i),d);
const upd=(db,c,i,d)=>updateDoc(ref(db,c,i),d);
const del=(db,c,i)=>deleteDoc(ref(db,c,i));
let pass=0,fail=0;
const check=async(name,fn)=>{try{await fn();console.log('PASS',name);pass++;}catch(e){console.log('FAIL',name,e.message);fail++;}};
const allow=(n,f)=>check(n,()=>assertSucceeds(f()));
const deny=(n,f)=>check(n,()=>assertFails(f()));
const student={school:'CEDAR',name:'Synthetic pupil',father:'Synthetic parent',status:'On roll',admNo:'A500',cl:'IV',sec:'A',gender:'b',cat:'Cat1'};
try {
await te.withSecurityRulesDisabled(async ctx=>{
  const db=ctx.firestore(), b=writeBatch(db), set=(c,i,d)=>b.set(ref(db,c,i),d);
  set('settings','app',{lockOn:false,restoreOpenUntil:0});
  set('meta','setup',{done:true});
  for(const [uid,role,school,extra] of [['sa','superadmin','ALL',{}],['hq','hq','ALL',{}],['source','clerk','CEDAR',{}],['receiver','clerk','MAPLE',{}],['third','clerk','PINE',{}],['principal','principal','CEDAR',{}],['teacher','teacher','CEDAR',{tcl:'IV',tsec:'A'}],['viewer','viewer','ALL',{}],['locked','clerk','CEDAR',{locked:true}]]) set('users',uid,{role,school,active:true,...extra});
  for(const sc of ['CEDAR','MAPLE','PINE']){set('schools',sc,{code:sc});set('stuIdx',sc,{i:{}});set('strength',sc,{d:{'IV|A|b':sc==='CEDAR'?500:sc==='MAPLE'?400:10},c:{'IV|Cat1':sc==='CEDAR'?500:sc==='MAPLE'?400:10},w:{}});}
  set('students','p1',student);set('students','p2',{...student,name:'Second pupil',admNo:'A501'});set('students','p3',{...student,name:'Third pupil',admNo:'A502'});
  set('students','other',{...student,school:'MAPLE',admNo:'M400'});
  set('tfrapps','r1',{curSchool:'CEDAR',choice1:'MAPLE',status:'Approved',name:student.name,father:student.father,admNo:'A500',cl:'IV'});
  set('tfrapps','r2',{curSchool:'CEDAR',choice1:'MAPLE',status:'Approved',name:'Second pupil',admNo:'A501',cl:'IV'});
  set('tfrapps','r3',{curSchool:'CEDAR',choice1:'MAPLE',status:'Approved',name:'Third pupil',admNo:'A502',cl:'IV'});
  set('tfrapps','external',{curSchool:'__other',choice1:'MAPLE',status:'Approved'});
  set('tfrapps','unknown',{curSchool:'UNKNOWN',choice1:'MAPLE',status:'Approved'});
  set('tfrapps','old',{curSchool:'CEDAR',choice1:'MAPLE',status:'Transferred'});
  set('staff','staff1',{school:'CEDAR',name:'Synthetic personnel'});
  set('hrApplicants','hr1',{schools:['CEDAR'],name:'Synthetic applicant'});
  set('feeBill','bill1',{school:'CEDAR',by:'source'});
  set('waiting','wait1',{school:'CEDAR',name:'Synthetic applicant'});
  set('pub','apply',{pool:true}); await b.commit();
});
console.log('PRODUCTION PERMISSIONS — unrelated roles/collections');
await te.withSecurityRulesDisabled(async ctx=>{await put(ctx.firestore(),'parentRequests','synthetic-request',{school:'CEDAR',status:'pending'});await put(ctx.firestore(),'parentRequestConfig','main',{enabled:true});});
for(const [label,client] of [['public',anon],['SA',sa],['DQ',hq],['school clerk',source],['teacher',teacher]]){
 await deny(label+' cannot directly read parent intake',()=>read(client,'parentRequests','synthetic-request'));
 await deny(label+' cannot directly write parent intake',()=>put(client,'parentRequests','unsafe',{school:'CEDAR',status:'completed'}));
 await deny(label+' cannot directly modify parent configuration',()=>upd(client,'parentRequestConfig','main',{enabled:false}));
}

await allow('clerk reads own student',()=>read(source,'students','p1'));
await deny('clerk cannot read other school student',()=>read(source,'students','other'));
await deny('anonymous cannot read student',()=>read(anon,'students','p1'));
await allow('teacher reads own class section',()=>read(teacher,'students','p1'));
await deny('viewer cannot read names without granted rights',()=>read(viewer,'students','p1'));
await allow('principal reads own school',()=>read(principal,'students','p1'));
await allow('HQ reads both schools',()=>read(hq,'students','other'));
await allow('SA reads both schools',()=>read(sa,'students','other'));
await deny('locked clerk cannot read students',()=>read(locked,'students','p1'));
await allow('locked clerk can read lock notice settings',()=>read(locked,'settings','app'));
await deny('clerk cannot modify other school strength',()=>upd(source,'strength','MAPLE',{'d.foo':1}));
await allow('clerk reads school staff',()=>read(source,'staff','staff1'));
await deny('other clerk denied school staff',()=>read(receiver,'staff','staff1'));
await allow('own clerk reads HR applicant',()=>read(source,'hrApplicants','hr1'));
await deny('other clerk denied HR applicant',()=>read(receiver,'hrApplicants','hr1'));
await allow('own clerk reads fee bill',()=>read(source,'feeBill','bill1'));
await deny('other clerk denied fee bill',()=>read(receiver,'feeBill','bill1'));
await allow('principal updates waiting applicant remarks',()=>upd(principal,'waiting','wait1',{schRemarks:'Reviewed'}));
await allow('public careers configuration remains readable',()=>read(anon,'pub','apply'));
await allow('ordinary verification approval can be submitted',()=>put(source,'approvals','verify1',{type:'verify',status:'pending',school:'CEDAR',by:'source'}));
await allow('ordinary verification approval can be decided',()=>upd(hq,'approvals','verify1',{status:'approved'}));
await allow('principal login approval still works',()=>put(principal,'approvals','login1',{type:'login',status:'pending',school:'CEDAR',by:'principal'}));
await allow('ordinary entry creation with server timestamp',()=>put(source,'transactions','ordinary',{school:'CEDAR',action:'NEW',status:'ok',by:'source',at:serverTimestamp()}));
await allow('ordinary movement can still be corrected by DQ',()=>upd(hq,'transactions','ordinary',{status:'void'}));
await allow('legacy ordinary transfer can be created',()=>put(source,'transfers','ordinary',{from:'CEDAR',to:'MAPLE',status:'sent'}));
await allow('legacy ordinary transfer can be accepted',()=>upd(receiver,'transfers','ordinary',{status:'school_accepted'}));
await allow('legacy ordinary transfer approval remains accepted by old rules',()=>put(receiver,'approvals','legacy',{type:'tfr',status:'pending',school:'MAPLE',by:'receiver',tfrId:'ordinary'}));
await allow('legacy DQ transfer decision still works',()=>upd(hq,'approvals','legacy',{status:'approved'}));
await deny('ordinary movement cannot be converted into linked movement',()=>upd(hq,'transactions','ordinary',{tfrAppId:'r1'}));

const start=(db,uid,r,t,p,override={})=>{const b=writeBatch(db); b.set(ref(db,'transfers',t),{from:'CEDAR',to:'MAPLE',status:'sent',tfrAppId:r,by:uid,at:serverTimestamp(),fromCl:'IV',fromSec:'A',toCl:'IV',gender:'b',outTx:{studentId:p,school:'CEDAR',action:'APEI_OUT'},...override});b.update(ref(db,'students',p),{pendTfr:t,updatedAt:serverTimestamp()});b.update(ref(db,'tfrapps',r),{linkedTfrId:t,linkedStudentId:p,linkedAt:serverTimestamp(),updatedAt:serverTimestamp(),updatedBy:uid});b.set(ref(db,'stuIdx','CEDAR'),{i:{[p]:student.admNo}},{merge:true});return b.commit();};
const allot=(db,uid,t,a,adm='B401')=>{const b=writeBatch(db);b.set(ref(db,'approvals',a),{type:'tfr',school:'MAPLE',from:'CEDAR',status:'pending',by:uid,tfrId:t,toCl:'IV',toSec:'A',newAdm:adm,date:'2026-12-23',at:serverTimestamp()});b.update(ref(db,'transfers',t),{status:'school_accepted',approvalId:a,toCl:'IV',toSec:'A',accBy:uid,accAt:serverTimestamp()});return b.commit();};
const decide=(db,t,a,status)=>{const b=writeBatch(db);b.update(ref(db,'transfers',t),status==='returned'?{status:'sent',accNote:'Correct number',approvalId:deleteField()}:{status:'rejected',rejReason:'Rejected',rejBy:'HQ',rejAt:serverTimestamp()});b.update(ref(db,'approvals',a),{status,decidedBy:'hq',decidedByName:'HQ',decidedAt:serverTimestamp(),decidedMs:Date.now(),decNote:'Correction'});return b.commit();};
const cancel=(db,uid,t,r,p)=>{const b=writeBatch(db);b.update(ref(db,'transfers',t),{status:'cancelled',cancelBy:uid,cancelAt:serverTimestamp()});b.update(ref(db,'tfrapps',r),{linkedTfrId:deleteField(),linkedStudentId:deleteField(),linkedAt:deleteField(),updatedAt:serverTimestamp(),updatedBy:uid});b.update(ref(db,'students',p),{pendTfr:deleteField(),updatedAt:serverTimestamp()});return b.commit();};
console.log('LINKED TRANSFER — exact application field shape');
await deny('receiver cannot directly complete internal parent request',()=>upd(receiver,'tfrapps','r1',{status:'Transferred'}));
await deny('SA cannot bypass direct internal request restriction',()=>upd(sa,'tfrapps','r1',{status:'Transferred'}));
await deny('HQ cannot bypass direct internal request restriction',()=>upd(hq,'tfrapps','r1',{status:'Transferred'}));
await deny('unknown school cannot be admitted directly',()=>upd(receiver,'tfrapps','unknown',{status:'Transferred'}));
await deny('internal request cannot be relabelled and admitted in one write',()=>upd(receiver,'tfrapps','r1',{curSchool:'__other',status:'Transferred'}));
await deny('wrong receiving clerk cannot complete external request',()=>upd(third,'tfrapps','external',{status:'Transferred'}));
await allow('explicitly external request can still be marked transferred by receiver',()=>upd(receiver,'tfrapps','external',{status:'Transferred',admittedTo:'MAPLE'}));
await allow('historical unlinked application may retain completed status',()=>upd(hq,'tfrapps','old',{remarks:'Historical record'}));
await deny('source may not link application without operational record',()=>upd(source,'tfrapps','r1',{linkedTfrId:'missing',linkedStudentId:'p1'}));
await deny('receiving clerk cannot start linked request',()=>start(receiver,'receiver','r1','t1','p1'));
await deny('HQ cannot start linked source verification',()=>start(hq,'hq','r1','t1','p1'));
await deny('forged link to a different receiving school denied',()=>start(source,'source','r1','t1','p1',{to:'PINE'}));
await allow('source verifies pupil and sends link atomically',()=>start(source,'source','r1','t1','p1'));
await deny('second transfer for same application cannot overwrite existing link',()=>start(source,'source','r1','t-new','p1'));
await deny('a different request cannot reuse pupil already awaiting transfer',()=>start(source,'source','r2','t-new','p1'));
await deny('source cannot allot receiver place',()=>allot(source,'source','t1','fake1'));
await deny('receiver cannot accept without matching approval',()=>upd(receiver,'transfers','t1',{status:'school_accepted',approvalId:'missing'}));
await deny('receiver cannot create orphan linked approval',()=>put(receiver,'approvals','orphan',{type:'tfr',school:'MAPLE',from:'CEDAR',by:'receiver',status:'pending',tfrId:'t1',newAdm:'B401'}));
await deny('receiver cannot change linked destination',()=>upd(receiver,'tfrapps','r1',{choice1:'PINE'}));
await deny('SA cannot delete linked application under broad grant',()=>del(sa,'tfrapps','r1'));
await deny('SA cannot delete linked transfer under broad grant',()=>del(sa,'transfers','t1'));
await allow('receiver allots and submits linked approval atomically',()=>allot(receiver,'receiver','t1','a1','B401'));
await deny('receiver cannot approve linked approval',()=>upd(receiver,'approvals','a1',{status:'approved'}));
await deny('DQ cannot approve transfer without movements and parent completion',()=>upd(hq,'transfers','t1',{status:'approved'}));
await deny('DQ cannot approve approval without transfer completion',()=>upd(hq,'approvals','a1',{status:'approved'}));
await deny('source cannot cancel awaiting DQ',()=>cancel(source,'source','t1','r1','p1'));
await allow('DQ returns request for receiver correction',()=>decide(hq,'t1','a1','returned'));
await allow('receiver re-allots with a fresh approval',()=>allot(receiver,'receiver','t1','a2','B402'));
await deny('returned approval cannot be reused for completion',()=>upd(hq,'approvals','a1',{status:'approved'}));
await check('strength untouched at both schools before final decision',async()=>{assert.equal((await read(hq,'strength','CEDAR')).data().d['IV|A|b'],500);assert.equal((await read(hq,'strength','MAPLE')).data().d['IV|A|b'],400);assert.equal((await read(hq,'students','p1')).data().status,'On roll');});
const complete=(db,uid,omitPupils=false)=>runTransaction(db,async x=>{
 const t=ref(db,'transfers','t1'),r=ref(db,'tfrapps','r1'),a=ref(db,'approvals','a2'),src=ref(db,'students','p1'),dst=ref(db,'students','p1-new'),idx=ref(db,'stuIdx','MAPLE');
 const [tr,req,app,pupil,index]=await Promise.all([t,r,a,src,idx].map(v=>x.get(v)));
 assert.equal(tr.data().status,'school_accepted');assert.equal(req.data().linkedTfrId,'t1');assert.equal(app.data().status,'pending');assert.equal(pupil.data().pendTfr,'t1');assert.ok(index.exists());
 x.update(t,{status:'approved',inTx:'in1',outTxId:'out1',toCl:'IV',toSec:'A',apprBy:uid,apprAt:serverTimestamp()});
 x.update(r,{status:'Transferred',admittedTx:'in1',admittedTo:'MAPLE',admittedAt:serverTimestamp(),updatedAt:serverTimestamp(),updatedBy:uid});
 x.update(a,{status:'approved',decidedBy:uid,decidedByName:uid,decidedAt:serverTimestamp(),decidedMs:Date.now(),decNote:'Reviewed'});
 if(!omitPupils){x.update(src,{status:'Transferred out',leftDate:'2026-12-23',leftReason:'Inter-school transfer',pendTfr:deleteField(),updatedAt:serverTimestamp()});x.set(dst,{...student,school:'MAPLE',admNo:'B402',prevSchool:'CEDAR',status:'On roll'});}
 for(const [id,school,action,sid,adm] of [['out1','CEDAR','APEI_OUT','p1','A500'],['in1','MAPLE','APEI_IN','p1-new','B402']]) x.set(ref(db,'transactions',id),{school,action,studentId:sid,admNo:adm,status:'ok',by:uid,at:serverTimestamp(),tfrId:'t1',tfrAppId:'r1',cl:'IV',sec:'A',gender:'b',cat:'Cat1'});
 for(const [school,n] of [['CEDAR',-1],['MAPLE',1]]) x.update(ref(db,'strength',school),new FieldPath('d','IV|A|b'),increment(n),new FieldPath('c','IV|Cat1'),increment(n));
 x.set(ref(db,'stuIdx','CEDAR'),{i:{p1:'Transferred out'}},{merge:true});
 x.set(ref(db,'stuIdx','MAPLE'),{i:{'p1-new':'On roll'}},{merge:true});
});
await deny('receiver cannot finalize the DQ transaction',()=>complete(receiver,'receiver'));
await deny('DQ cannot complete linked transaction without changing pupil records',()=>complete(hq,'hq',true));
await allow('DQ completes full 11-document write: link, approval, two logs, counts and student/index records',()=>complete(hq,'hq'));
await check('final strengths 499 and 401, same total of 900, exactly one on-roll pupil',async()=>{assert.equal((await read(hq,'strength','CEDAR')).data().d['IV|A|b'],499);assert.equal((await read(hq,'strength','MAPLE')).data().d['IV|A|b'],401);assert.equal((await read(hq,'students','p1')).data().status,'Transferred out');assert.equal((await read(hq,'students','p1-new')).data().status,'On roll');assert.equal((await read(hq,'tfrapps','r1')).data().status,'Transferred');});
await deny('HQ cannot reopen completed transfer',()=>upd(hq,'transfers','t1',{status:'sent'}));
await deny('SA cannot reopen completed transfer',()=>upd(sa,'transfers','t1',{status:'sent'}));
await deny('SA cannot change completed parent link',()=>upd(sa,'tfrapps','r1',{status:'Approved'}));
await deny('HQ cannot void one linked movement',()=>upd(hq,'transactions','out1',{status:'void'}));
await deny('SA cannot void one linked movement',()=>upd(sa,'transactions','in1',{status:'void'}));
await deny('HQ cannot alter completed approval',()=>upd(hq,'approvals','a2',{status:'returned'}));
await deny('SA cannot delete completed transfer',()=>del(sa,'transfers','t1'));
await allow('a new ordinary transfer may be initiated from the current school',()=>put(receiver,'transfers','new-transfer',{from:'MAPLE',to:'CEDAR',status:'sent'}));
await allow('second source link started for rejection test',()=>start(source,'source','r2','t2','p2'));
await allow('receiving school rejects before allotment',()=>upd(receiver,'transfers','t2',{status:'rejected',rejReason:'No place',rejBy:'receiver',rejAt:serverTimestamp()}));
await allow('source cancels rejected link and clears pending flag',()=>cancel(source,'source','t2','r2','p2'));
await check('rejected request remains Approved, unlinked, pupil on roll',async()=>{const r=(await read(source,'tfrapps','r2')).data(),p=(await read(source,'students','p2')).data();assert.equal(r.status,'Approved');assert.equal(r.linkedTfrId,undefined);assert.equal(p.status,'On roll');assert.equal(p.pendTfr,undefined)});
await allow('third link started by SA on behalf of source',()=>start(sa,'sa','r3','t3','p3'));
await allow('SA submits allotment on behalf of receiver',()=>allot(sa,'sa','t3','a3','B403'));
await allow('DQ rejects pending approval',()=>decide(hq,'t3','a3','rejected'));
await allow('source clears rejected linked request',()=>cancel(source,'source','t3','r3','p3'));
await allow('SA retains intentional legacy cleanup permission for ordinary transfer',()=>del(sa,'transfers','ordinary'));
await allow('SA can open original full backup restore window',()=>upd(sa,'settings','app',{restoreOpenUntil:Date.now()+60000}));
await allow('SA can restore a legacy unlisted collection within original window',()=>put(sa,'legacyBackupTest','legacy',{restored:true}));
await allow('SA can close restore window',()=>upd(sa,'settings','app',{restoreOpenUntil:0}));
await deny('SA cannot write unlisted collection outside restore window',()=>put(sa,'legacyBackupTest','not-allowed',{restored:false}));

console.log('V6.2 — recipient directory, private messages, flag routing, photos and output audit');
const dir={name:'',role:'teacher',school:'CEDAR',wing:'',tcl:'IV',tsec:'A',active:true};
await allow('teacher publishes own minimal recipient profile',()=>put(teacher,'mailDirectory','teacher',dir));
await allow('clerk reads safe recipient directory',()=>getDocs(collection(source,'mailDirectory')));
await deny('anonymous cannot read recipient directory',()=>getDocs(collection(anon,'mailDirectory')));
await deny('locked account cannot read recipient directory',()=>getDocs(collection(locked,'mailDirectory')));
await deny('teacher cannot publish password or private fields',()=>put(teacher,'mailDirectory','teacher',{...dir,password:'private'}));
await deny('clerk cannot impersonate another directory entry',()=>put(source,'mailDirectory','teacher',dir));
await allow('principal can synchronise own-school teacher directory',()=>put(principal,'mailDirectory','teacher',dir));
const message={v62:true,from:'teacher',fromName:'',fromRole:'teacher',school:'CEDAR',parts:['teacher','receiver','principal'],toUid:'receiver',cc:['principal'],flag:false,flagSchool:'',status:'open',bc:false,viaHead:false,posts:[{id:'p1',by:'teacher',text:'Test message'}],lastBy:'teacher',lastMs:Date.now(),atMs:Date.now()};
await allow('teacher sends directly with CC',()=>put(teacher,'msgs','direct',message));
await allow('primary recipient reads direct message',()=>read(receiver,'msgs','direct'));
await allow('CC recipient reads direct message',()=>read(principal,'msgs','direct'));
await allow('Super Admin sees every direct conversation',()=>read(sa,'msgs','direct'));
await deny('unrelated clerk cannot read direct conversation',()=>read(third,'msgs','direct'));
await deny('DQ without general oversight cannot read private conversation',()=>read(hq,'msgs','direct'));
await deny('teacher cannot forge sender UID',()=>put(teacher,'msgs','spoof',{...message,from:'source'}));
await deny('participant cannot silently add a recipient',()=>upd(receiver,'msgs','direct',{parts:['teacher','receiver','principal','third']}));
await allow('recipient can reply',()=>upd(receiver,'msgs','direct',{posts:[...message.posts,{by:'receiver',text:'Reply'}],lastBy:'receiver'}));
await deny('participant cannot rewrite older message text',()=>upd(receiver,'msgs','direct',{posts:[{by:'teacher',text:'Rewritten'}],lastBy:'receiver'}));
await deny('participant cannot forge regional appointment',()=>put(teacher,'mailDirectory','teacher',{...dir,regionalPost:'rd'}));
await allow('teacher can publish empty regional appointment metadata',()=>put(teacher,'mailDirectory','teacher',{...dir,regionalPost:''}));
await allow('SA can query all conversations',()=>getDocs(collection(sa,'msgs')));
const flagged={...message,parts:['teacher'],toUid:'rd',cc:[],flag:true,flagSchool:'CEDAR'};
await allow('teacher raises a flag for own school',()=>put(teacher,'msgs','flag',flagged));
await deny('teacher cannot route flag as another school',()=>put(teacher,'msgs','badflag',{...flagged,flagSchool:'MAPLE'}));
await allow('DQ sees flag without mailAll',()=>getDocs(query(collection(hq,'msgs'),where('flag','==',true))));
await allow('concerned clerk sees own flag',()=>getDocs(query(collection(source,'msgs'),where('flag','==',true),where('flagSchool','==','CEDAR'))));
await deny('other clerk cannot read flag',()=>read(receiver,'msgs','flag'));

const flagChange=(uid,status)=>{
  const atMs=Date.now();
  const post={
    id:'flag-'+uid+'-'+status,
    by:uid,
    byName:uid,
    kind:'sys',
    text:status==='addressed'
      ?'Resolved: checked':'Reopened: needs review',
    atMs
  };
  return {
    status,
    resolvedBy:uid,
    resolvedAtMs:atMs,
    lastBy:uid,
    lastMs:atMs,
    addrBy:uid,
    posts:arrayUnion(post),
    ['readBy.'+uid]:atMs
  };
};

await deny('teacher cannot resolve flag',()=>
  upd(teacher,'msgs','flag',flagChange('teacher','addressed')));

await deny('unrelated clerk cannot resolve flag',()=>
  upd(receiver,'msgs','flag',flagChange('receiver','addressed')));

await deny('concerned clerk cannot erase previous flag posts',()=>
  upd(source,'msgs','flag',{
    ...flagChange('source','addressed'),
    posts:[{by:'source',text:'Replaced history'}]
  }));

await deny('concerned clerk cannot forge flag post author',()=>
  upd(source,'msgs','flag',{
    ...flagChange('source','addressed'),
    posts:arrayUnion({by:'teacher',text:'Forged resolution'})
  }));

await allow('concerned clerk resolves flag',()=>
  upd(source,'msgs','flag',flagChange('source','addressed')));

await check('resolution preserves original post and appends clerk audit',async()=>{
  const d=(await read(source,'msgs','flag')).data();
  assert.equal(d.status,'addressed');
  assert.equal(d.resolvedBy,'source');
  assert.equal(d.posts.length,flagged.posts.length+1);
  assert.deepEqual(d.posts.slice(0,-1),flagged.posts);
  assert.equal(d.posts.at(-1).by,'source');
});

await allow('DQ reopens flag',()=>
  upd(hq,'msgs','flag',flagChange('hq','open')));

await check('reopening retains original post and clerk resolution',async()=>{
  const d=(await read(hq,'msgs','flag')).data();
  assert.equal(d.status,'open');
  assert.equal(d.resolvedBy,'hq');
  assert.equal(d.posts.length,flagged.posts.length+2);
  assert.deepEqual(d.posts.slice(0,-2),flagged.posts);
  assert.equal(d.posts.at(-2).by,'source');
  assert.equal(d.posts.at(-1).by,'hq');
});
const pic={threadId:'direct',by:'teacher',data:'data:image/jpeg;base64,AAAA',at:serverTimestamp()};
await allow('sender attaches a bounded photo to conversation',()=>put(teacher,'msgPhotos','photo',pic));
await allow('recipient views attached photo',()=>read(receiver,'msgPhotos','photo'));
await allow('SA views attached photo',()=>read(sa,'msgPhotos','photo'));
await deny('unrelated account cannot view attachment',()=>read(third,'msgPhotos','photo'));
await deny('unrelated user cannot upload into conversation',()=>put(third,'msgPhotos','bad',{...pic,by:'third'}));
await deny('invalid attachment MIME is rejected',()=>put(teacher,'msgPhotos','badmime',{...pic,data:'data:text/html;base64,AAAA'}));
await deny('photo exceeding bounded document size is rejected',()=>put(teacher,'msgPhotos','big',{...pic,data:'data:image/jpeg;base64,'+'A'.repeat(350001)}));
await allow('photo and newly-created conversation commit atomically',()=>{const b=writeBatch(teacher);b.set(ref(teacher,'msgs','new-photo-thread'),message);b.set(ref(teacher,'msgPhotos','newphoto'),{...pic,threadId:'new-photo-thread'});return b.commit();});
const auditOutput={school:'CEDAR',cl:'IV',sec:'A',period:'2026-12',kind:'register',mode:'print / PDF',by:'teacher',byName:'',byRole:'teacher',atMs:Date.now(),at:serverTimestamp()};
await allow('teacher records own class attendance output',()=>put(teacher,'attPrints','print1',auditOutput));
await allow('teacher sees own output history',()=>getDocs(query(collection(teacher,'attPrints'),where('by','==','teacher'))));
await allow('principal sees school output history',()=>getDocs(query(collection(principal,'attPrints'),where('school','==','CEDAR'))));
await allow('Super Admin sees attendance output history',()=>getDocs(collection(sa,'attPrints')));
await deny('other school clerk denied output log',()=>read(receiver,'attPrints','print1'));
await deny('teacher cannot log another class',()=>put(teacher,'attPrints','wrongclass',{...auditOutput,cl:'V'}));
await deny('teacher cannot forge audit actor',()=>put(teacher,'attPrints','wrongactor',{...auditOutput,by:'source'}));
await deny('attendance log cannot be edited by actor',()=>upd(teacher,'attPrints','print1',{period:'2026-11'}));
await deny('attendance log cannot be deleted by ordinary account',()=>del(teacher,'attPrints','print1'));

console.log('V6.3 EXACT SECTION SCOPES AND PORTABLE ATTENDANCE');
const mk=(uid)=>te.authenticatedContext(uid,{firebase:{sign_in_provider:'password'}}).firestore();
const hA=mk('headA'),hB=mk('headB'),h0=mk('head0'),tNew=mk('teacherNew');
const dd='2026-12-03',month='2026-12',sourceId='CEDAR_IV_A_'+dd,otherId='CEDAR_IV_B_'+dd;
const reg={school:'CEDAR',cl:'IV',sec:'A',day:dd,ym:month,r:['hist1','hist2'],a:['hist1'],l:[],x:{},am:{},n:2,p:1,byUid:'teacher',byRole:'teacher',by:'Teacher',atMs:1234};
await te.withSecurityRulesDisabled(async ctx=>{const db=ctx.firestore(),b=writeBatch(db),set=(c,i,d)=>b.set(ref(db,c,i),d);
 set('users','headA',{role:'principal',school:'CEDAR',active:true,headMode:true,headSchool:'CEDAR',headSections:['IV|A'],name:'Head A'});
 set('users','headB',{role:'principal',school:'CEDAR',active:true,headMode:true,headSections:['IV|B'],name:'Head B'});
 set('users','head0',{role:'principal',school:'CEDAR',active:true,appt:'Section Head',wing:'Whole school / office'});
 set('users','teacherNew',{role:'teacher',school:'MAPLE',active:true,tcl:'V',tsec:'B'});
 set('students','hist1',{...student,admNo:'H1'});set('students','hist2',{...student,admNo:'H2'});set('students','histB',{...student,admNo:'HB',sec:'B'});
 set('att',otherId,{...reg,sec:'B',r:['histB'],a:[],p:1,n:1});set('attLog','headLogA',{school:'CEDAR',cl:'IV',sec:'A',by:'teacher',day:dd});set('attLog','headLogB',{school:'CEDAR',cl:'IV',sec:'B',by:'teacher',day:dd});
 await b.commit();});
await allow('head reads assigned student',()=>read(hA,'students','hist1'));
await deny('head denied another section student',()=>read(hA,'students','histB'));
await deny('head denied another school student',()=>read(hA,'students','other'));
await deny('unconfigured legacy head denied student',()=>read(h0,'students','hist1'));
await deny('head cannot open school-wide index',()=>read(hA,'stuIdx','CEDAR'));
await deny('head cannot change own permission scope',()=>upd(hA,'users','headA',{headSections:['IV|B']}));
await allow('SA can edit head assignments',()=>upd(sa,'users','headA',{headSections:['IV|A']}));
await allow('head can query exact class and section',()=>getDocs(query(collection(hA,'students'),where('school','==','CEDAR'),where('cl','==','IV'),where('sec','==','A'))));
await deny('head cannot query all school students',()=>getDocs(query(collection(hA,'students'),where('school','==','CEDAR'))));
await allow('head can read assigned attendance log',()=>read(hA,'attLog','headLogA'));
await deny('head cannot read another section attendance log',()=>read(hA,'attLog','headLogB'));
await deny('head denied attendance in other section',()=>read(hA,'att',otherId));
await deny('head cannot overwrite attendance in other section',()=>put(hA,'att',otherId,{...reg}));
const hist=(id,kind)=>({stuId:id,ym:month,lastSource:sourceId,cells:{[sourceId]:{school:'CEDAR',cl:'IV',sec:'A',day:dd,source:sourceId,st:kind,kind,amended:false,atMs:1234}}});
await allow('teacher atomically writes register and per-student history',()=>{const b=writeBatch(teacher);b.set(ref(teacher,'att',sourceId),reg);b.set(ref(teacher,'attHistory','hist1~'+month),hist('hist1','A'),{merge:true});b.set(ref(teacher,'attHistory','hist2~'+month),hist('hist2','P'),{merge:true});return b.commit();});
await allow('assigned head queries only assigned attendance',()=>getDocs(query(collection(hA,'att'),where('school','==','CEDAR'),where('cl','==','IV'),where('sec','==','A'),where('day','==',dd))));
await deny('head cannot query whole school registers',()=>getDocs(query(collection(hA,'att'),where('school','==','CEDAR'))));
await allow('assigned head reads pupil history',()=>read(hA,'attHistory','hist1~'+month));
await deny('other head denied pupil history',()=>read(hB,'attHistory','hist1~'+month));
await deny('teacher cannot forge pupil attendance status',()=>put(teacher,'attHistory','hist1~'+month,hist('hist1','P')));
await deny('teacher cannot project student outside source roster',()=>put(teacher,'attHistory','histB~'+month,hist('histB','P')));
await allow('SA moves same student record to another school class',()=>upd(sa,'students','hist1',{school:'MAPLE',cl:'V',sec:'B'}));
await allow('new teacher reads transferred pupil history',()=>read(tNew,'attHistory','hist1~'+month));
await deny('old teacher cannot read transferred pupil history',()=>read(teacher,'attHistory','hist1~'+month));
await deny('receiving teacher denied history of other pupil',()=>read(tNew,'attHistory','hist2~'+month));
await allow('receiving clerk reads transferred history',()=>read(receiver,'attHistory','hist1~'+month));
await allow('head can record output from assigned class',()=>put(hA,'attPrints','headprint',{...auditOutput,by:'headA',byName:'Head A',byRole:'principal'}));
await deny('head cannot record output from other section',()=>put(hA,'attPrints','headbadprint',{...auditOutput,sec:'B',by:'headA',byName:'Head A',byRole:'principal'}));

const group=Array.from({length:45},(_,i)=>'roll'+i),date2='2026-12-04',src2='CEDAR_IV_A_'+date2,reg2={...reg,day:date2,r:group,a:[],n:group.length,p:group.length,atMs:2000};
const fullHistory=(id,kind,amended=false,atMs=2000)=>({stuId:id,ym:month,lastSource:src2,cells:{[src2]:{school:'CEDAR',cl:'IV',sec:'A',day:date2,source:src2,st:kind,kind,amended,atMs}}});
await allow('45-pupil teacher roll plus 45 history documents commit in one batch',()=>{const b=writeBatch(teacher);b.set(ref(teacher,'att',src2),reg2);for(const id of group)b.set(ref(teacher,'attHistory',id+'~'+month),fullHistory(id,'P'),{merge:true});return b.commit();});
await allow('head can amend a prior roll and update all corresponding projections atomically',()=>{const b=writeBatch(hA),am={roll0:{by:'headA',remark:'Verified record'}};b.set(ref(hA,'att',src2),{...reg2,a:['roll0'],p:44,am,amAt:3000});for(const id of group)b.set(ref(hA,'attHistory',id+'~'+month),fullHistory(id,id==='roll0'?'A':'P',id==='roll0',3000),{merge:true});return b.commit();});

// v6.4: parent accounts have no direct database access, automation state is server-owned.
const parent=te.authenticatedContext('parentSynthetic',{email:'guardian@example.com',email_verified:true,firebase:{sign_in_provider:'password'}}).firestore();
await te.withSecurityRulesDisabled(async ctx=>{const db=ctx.firestore();await put(db,'opsContacts','hist1',{active:true,verified:true,studentId:'hist1',email:'guardian@example.com'});await put(db,'opsInvoices','fixture',{studentId:'hist1',school:'MAPLE'});await put(db,'opsDelivery','fixture',{studentId:'hist1',school:'MAPLE',state:'queued'});await put(db,'opsBankReady','fixture',{school:'MAPLE',fingerprint:'sample'});});
await deny('verified parent cannot bypass callable and read raw child',()=>read(parent,'students','hist1'));
await deny('verified parent cannot read direct attendance history',()=>read(parent,'attHistory','hist1~'+month));
await deny('verified parent cannot read direct contacts',()=>read(parent,'opsContacts','hist1'));
await deny('verified parent cannot read direct invoices',()=>read(parent,'opsInvoices','fixture'));
await deny('verified parent cannot read the staff directory',()=>getDocs(collection(parent,'mailDirectory')));
await deny('verified parent cannot self-create guardian link',()=>put(parent,'opsContacts','hist2',{active:true,verified:true,studentId:'hist2',email:'guardian@example.com'}));
await deny('clerk cannot tamper with queue directly',()=>upd(receiver,'opsDelivery','fixture',{state:'sent'}));
await allow('superadmin can inspect ops delivery audit',()=>read(sa,'opsDelivery','fixture'));
await deny('superadmin cannot tamper with queue directly',()=>upd(sa,'opsDelivery','fixture',{state:'sent'}));
await deny('clerk cannot alter bank confirmation directly',()=>upd(receiver,'opsBankReady','fixture',{fingerprint:'forged'}));
await deny('superadmin cannot alter bank confirmation directly',()=>upd(sa,'opsBankReady','fixture',{fingerprint:'forged'}));
await deny('parent cannot read bank register',()=>read(parent,'opsBankReady','fixture'));
await allow('superadmin may inspect bank confirmation audit',()=>read(sa,'opsBankReady','fixture'));
await te.withSecurityRulesDisabled(async ctx=>{await upd(ctx.firestore(),'settings','app',{restoreOpenUntil:Date.now()+120000});});
await deny('restore window cannot overwrite server-owned records',()=>upd(sa,'opsContacts','hist1',{email:'other@example.com'}));
await te.withSecurityRulesDisabled(async ctx=>{await upd(ctx.firestore(),'settings','app',{restoreOpenUntil:0});});

// v6.4.2 protected disciplinary and certificate data, including during restore.
await te.withSecurityRulesDisabled(async ctx=>{const db=ctx.firestore();await put(db,'students','v642-exp',student);await put(db,'opsDiscipline','v642',{school:'CEDAR',studentId:'v642-exp',events:[]});await put(db,'opsSLC','v642',{school:'CEDAR',number:'SLC/CEDAR/2026/00001'});});
await deny('clerk cannot directly expel a pupil',()=>upd(source,'students','v642-exp',{status:'Expelled'}));
await deny('clerk cannot create pre-expelled record',()=>put(source,'students','v642-exp2',{...student,status:'Expelled'}));
await allow('DQ may approve pupil expulsion',()=>upd(hq,'students','v642-exp',{status:'Expelled'}));
await deny('clerk cannot directly reinstate an expelled pupil',()=>upd(source,'students','v642-exp',{status:'On roll'}));
await deny('clerk cannot read raw discipline history',()=>read(source,'opsDiscipline','v642'));
await allow('SA may back up discipline record',()=>read(sa,'opsDiscipline','v642'));
await deny('SA cannot directly overwrite discipline history',()=>upd(sa,'opsDiscipline','v642',{events:[{kind:'suspend'}]}));
await deny('SA cannot directly overwrite certificate',()=>upd(sa,'opsSLC','v642',{number:'forged'}));
await deny('clerk cannot directly write certificate sequence',()=>put(source,'opsSLCSeq','v642',{next:1}));
}finally{await te.cleanup();}
console.log('RESULT:',pass,'passed,',fail,'failed');
process.exit(fail?1:0);
