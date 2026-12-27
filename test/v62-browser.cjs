// Synthetic-only UI regression. Does not connect with Firebase or real students.
const {chromium}=require('playwright'),fs=require('fs'),http=require('http'),assert=require('assert/strict');
const html=fs.readFileSync(process.argv[2],'utf8').replace(/^  Local\.apply = async function\(\).*$/m,'');
const server=http.createServer((q,r)=>{r.writeHead(200,{'Content-Type':'text/html'});r.end(html);});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port+'/';const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']});try{
 const page=await browser.newPage({viewport:{width:1280,height:900}}),errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error('PAGE ERROR',e.message);});await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());await page.addInitScript(()=>{window.print=()=>{window.__printed=true;};});
 await page.goto(base);await page.locator('[data-act=demoLogin]').first().waitFor();
 const seed=await page.evaluate(()=>{const key='sp_demo_v4',s=JSON.parse(localStorage.getItem(key));const T=Object.values(s.users).find(u=>u.role==='teacher'),H=Object.values(s.users).find(u=>u.role==='principal'&&u.school===T.school),SA=Object.values(s.users).find(u=>u.role==='superadmin'),C=Object.values(s.users).find(u=>u.role==='clerk'&&u.school===T.school);const day=new Date().toISOString().slice(0,10);const cls=s.schools[T.school].classes.find(x=>x.cl===T.tcl)||s.schools[T.school].classes[0];T.tcl=cls.cl;T.tsec=cls.secs[0].s;H.appt='Principal';H.headMode=false;H.wing='Whole school / office';s.users['unmarked']={uid:'unmarked',name:'Synthetic Unmarked Teacher',role:'teacher',school:T.school,tcl:cls.cl,tsec:cls.secs[1]?.s||cls.secs[0].s,active:true};const rows=Object.values(s.students).filter(x=>x.school===T.school&&x.cl===T.tcl&&x.sec===T.tsec&&x.status==='On roll');s.att||={};s.att[[T.school,T.tcl,T.tsec,day].join('_').replace(/[\/\s]+/g,'_')]={school:T.school,cl:T.tcl,sec:T.tsec,day,ym:day.slice(0,7),a:[],l:[],r:rows.map(r=>r.id),n:rows.length,p:rows.length,byUid:T.uid,by:T.name,byRole:'teacher',atMs:Date.now()};localStorage.setItem(key,JSON.stringify(s));return {T,H,SA,C,day,yday:new Date(Date.now()-864e5).toISOString().slice(0,10),cl:T.tcl,sec:T.tsec};});
 const go=async(uid,hash)=>{await page.evaluate(uid=>localStorage.setItem('sp_demo_v4_who',uid),uid);await page.goto(base+'#'+hash);await page.reload();await page.waitForTimeout(650);const b=page.getByRole('button',{name:'No thanks'});if(await b.count())await b.click();};
 const st=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('sp_demo_v4')));
 console.log('Seed users',seed.T.uid,seed.H.uid,seed.SA.uid,seed.C.uid);
 await go(seed.H.uid,'students?tab=att&at=today');await page.getByText('Teacher attendance marking',{exact:false}).first().waitFor({timeout:7000});assert.match(await page.locator('body').innerText(),/Marked by teacher/);assert.match(await page.locator('body').innerText(),/Synthetic Unmarked Teacher/);assert.match(await page.locator('body').innerText(),/Not marked/);console.log('PASS principal sees teachers and marking statuses');
 await go(seed.H.uid,'students?tab=att&at=reg&aC='+encodeURIComponent(seed.cl)+'&aX='+encodeURIComponent(seed.sec));await page.locator('#attRegTbl table').waitFor({timeout:10000});await page.locator('[data-act=attRegPrint]').click();await page.getByText('Monthly attendance register — preview',{exact:true}).waitFor();await page.locator('[data-act=v62Output]').click();await page.waitForTimeout(650);assert.ok(Object.values((await st()).attPrints||{}).some(x=>x.by===seed.H.uid&&x.kind==='register'));assert.ok(await page.evaluate(()=>window.__printed));console.log('PASS monthly preview, print and immutable-output record');
 await go(seed.H.uid,'students?tab=att&at=outputs');await page.getByText('Attendance output history',{exact:true}).waitFor();assert.match(await page.locator('body').innerText(),/print \/ PDF/);console.log('PASS attendance output history');
 await go(seed.H.uid,'students?tab=att&at=month');await page.locator('[data-act=monPrint][data-m=one]').waitFor({timeout:10000});await page.locator('[data-act=monPrint][data-m=one]').click();await page.getByText('Monthly attendance sheet — preview',{exact:true}).waitFor({timeout:5000});await page.locator('[data-act=v62Output]').click();await page.waitForTimeout(600);assert.ok(Object.values((await st()).attPrints||{}).some(x=>x.kind==='month'));console.log('PASS month sheet calendar preview and print history');
 await go(seed.T.uid,'attend');await page.getByText('My attendance marking for',{exact:false}).first().waitFor({timeout:8000});assert.match(await page.locator('body').innerText(),/Marked by you/);console.log('PASS teacher login displays own marking status');

 await go(seed.T.uid,'mail');await page.locator('[data-act=v62Compose]').click();await page.locator('#v62To').selectOption(seed.C.uid);await page.locator('#v62CC').selectOption([seed.H.uid]);await page.locator('#v62Subject').fill('Synthetic direct conversation');await page.locator('#v62Text').fill('Testing direct message, CC and attachment');await page.locator('#v62ComposeFiles').setInputFiles({name:'test.png',mimeType:'image/png',buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jLh0AAAAASUVORK5CYII=','base64')});await page.locator('[data-act=v62Send]').click();await page.waitForTimeout(800);
 let state=await st(),entry=Object.entries(state.msgs||{}).find(([_,x])=>x.subj==='Synthetic direct conversation');assert.ok(entry,'message saved');assert.ok(entry[1].parts.includes(seed.C.uid));assert.ok(entry[1].parts.includes(seed.H.uid));assert.ok(entry[1].posts[0].photos?.length);assert.ok(state.msgPhotos[entry[1].posts[0].photos[0]]);console.log('PASS direct message, CC and photo stored');
 await go(seed.C.uid,'mail?mt='+entry[0]);await page.getByText('Synthetic direct conversation',{exact:true}).first().waitFor();await page.locator('[data-act=v62Photo]').click();await page.locator('#modalRoot img').waitFor();await page.locator('#modalRoot [data-act=closeModal]').click();await page.locator('[data-act=v62Forward]').first().click();await page.locator('#v62To').selectOption(seed.H.uid);await page.locator('[data-act=v62Send]').click();await page.waitForTimeout(600);state=await st();assert.ok(Object.values(state.msgs).some(x=>x.subj==='Fwd: Synthetic direct conversation'&&x.posts[0].photos?.length));console.log('PASS recipient opens photo and forwards message with copied photo');
 await go(seed.T.uid,'mail');await page.locator('[data-act=v62Flag]').click();await page.locator('#v62Subject').fill('Synthetic flag');await page.locator('#v62Text').fill('Please review a sample discrepancy');await page.locator('[data-act=v62Send]').click();await page.waitForTimeout(600);entry=Object.entries((await st()).msgs).find(([_,x])=>x.subj==='Synthetic flag');assert.ok(entry?.[1].flag);await go(seed.C.uid,'mail?b=flags&mt='+entry[0]);await page.locator('[data-act=v62FlagStatus]').click();await page.locator('#v62Resolution').fill('Checked and corrected');await page.locator('[data-act=v62Resolve]').click();await page.waitForTimeout(600);assert.equal((await st()).msgs[entry[0]].status,'addressed');console.log('PASS teacher raises flag; concerned clerk records resolution');
 
await go(seed.SA.uid,'mail?b=all');

await page.getByText('Conversation oversight',{
  exact:true
}).waitFor();

const snapshot = await page.waitForFunction(() => {
  const root = document.querySelector('#v643OversightRows');
  if (!root) return null;

  const subjects = Array.from(
    root.querySelectorAll('button[data-act="v643Review"]')
  )
    .filter(el => el.getClientRects().length > 0 &&
      getComputedStyle(el).visibility === 'visible')
    .map(el => el.innerText.trim());

  return subjects.includes('Synthetic direct conversation') &&
    subjects.includes('Synthetic flag') ? subjects : null;

}, undefined, {timeout: 15000});

const subjects = await snapshot.jsonValue();
await snapshot.dispose();

assert.ok(subjects.includes('Synthetic direct conversation'));
assert.ok(subjects.includes('Synthetic flag'));

console.log('PASS Super Admin all conversations');
 await go(seed.SA.uid,'dash');await page.locator('[data-chg=dashDay]').fill(seed.yday);await page.locator('[data-chg=dashDay]').dispatchEvent('change');await page.waitForTimeout(1400);assert.match(await page.locator('body').innerText(),/selected calendar day/);assert.match(await page.locator('body').innerText(),/Not recorded|snapshot/);assert.match(await page.locator('body').innerText(),/Daily entry status/);console.log('PASS history dashboard uses date-bounded metrics');
 await page.setViewportSize({width:390,height:844});await go(seed.T.uid,'mail');await page.locator('[data-act=v62Compose]').click();await page.locator('#v62To').waitFor();assert.equal(await page.locator('#v62ComposeCamera').getAttribute('capture'),'environment');console.log('PASS mobile compose with camera control');
 assert.deepEqual(errors,[]);console.log('BROWSER PASS — all v6.2 flows, no uncaught page errors');
 }finally{await browser.close();server.close();}})().catch(e=>{console.error(e);server.close();process.exit(1);});
