// Synthetic writable copy in memory ONLY: never ship this copy or connect it to Firebase.
const { chromium } = require('playwright');
const fs=require('fs'),http=require('http'),assert=require('assert/strict');
const html=fs.readFileSync(process.argv[2]||'dist/_ubtest/index.html','utf8').replace(/^  Local\.apply = async function\(\).*$/m,'');
const server=http.createServer((req,res)=>{res.writeHead(200,{'Content-Type':'text/html'});res.end(html)});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']});
try{
const page=await browser.newPage({viewport:{width:1280,height:900}});
const errors=[];page.on('pageerror',e=>errors.push(e.message));
await page.route('**/*',r=>r.request().url().startsWith('http://127.0.0.1:')?r.continue():r.abort());
const base='http://127.0.0.1:'+server.address().port+'/';
await page.goto(base); await page.locator('[data-act=demoLogin]').first().waitFor({timeout:20000});
console.log('roles', await page.locator('[data-act=demoLogin]').allTextContents());
const seed=await page.evaluate(()=>{const k='sp_demo_v4',s=JSON.parse(localStorage.getItem(k));const rs=Object.values(s.students);const r=rs.find(r=>r.school==='CEDAR'&&r.status==='On roll'&&s.schools.CEDAR.classes.some(c=>c.cl===r.cl)&&s.schools.MAPLE.classes.some(c=>c.cl===r.cl));s.tfrapps||={};s.tfrapps['TR-TEST']={id:'TR-TEST',name:r.name,father:r.father,admNo:r.admNo,cl:r.cl,gender:r.gender,cat:r.cat,curSchool:'CEDAR',choice1:'MAPLE',status:'Approved',appDate:new Date().toISOString().slice(0,10),session:s.settings.app.session||'2026-27',at:Date.now(),school:'CEDAR'};localStorage.setItem(k,JSON.stringify(s));return [r,s.settings.app.session,Object.keys(s.users),Object.keys(s.tfrapps)];});
assert.ok(seed[0]);
const go=async(uid,hash)=>{await page.evaluate(uid=>localStorage.setItem('sp_demo_v4_who',uid),uid);await page.goto(base+'#'+hash);await page.reload();await page.waitForTimeout(700);const no=page.getByRole('button',{name:'No thanks'});if(await no.count()) await no.click();};
const state=()=>page.evaluate(()=>{const s=JSON.parse(localStorage.getItem('sp_demo_v4'));return {req:s.tfrapps['TR-TEST'],transfers:Object.values(s.transfers),approvals:Object.values(s.approvals||{}),students:Object.values(s.students).filter(x=>x.admNo==='B9876'||x.admNo==='B9877'),strength:s.strength}});
await go('c-maple','waiting?tab=tfr');assert.equal(await page.locator('[data-act=tfrAdmit][data-id=TR-TEST]').count(),0);assert.equal(await page.locator('[data-act=tfrStart][data-id=TR-TEST]').count(),0);assert.match(await page.locator('body').innerText(),/Awaiting CEDAR verification/);console.log('PASS receiving clerk cannot admit before source verifies');
await go('c-cedar','waiting?tab=tfr');assert.equal(await page.locator('[data-act=tfrStart][data-id=TR-TEST]').count(),1); console.log('PASS source clerk sees Verify & send');
await page.locator('[data-act=tfrStart][data-id=TR-TEST]').click({timeout:5000});await page.getByRole('button',{name:'Confirm & send'}).click({timeout:5000});await page.waitForTimeout(500);assert.ok((await state()).req.linkedTfrId);console.log('PASS source verified, linked transfer sent');
await go('c-maple','transfers');console.log('PASS destination transfer queue opened');
await page.locator('[data-act=acceptTfr]').first().click({timeout:5000});await page.locator('#aAdm').fill('B9876');await page.locator('form[data-form=acceptTfr] button.btn.p').click();await page.waitForTimeout(600);
let s=await state();assert.equal(s.transfers[0].status,'school_accepted');console.log('PASS receiver allotted and submitted for DQ');
await go('hq','approvals?at=stu');console.log('PASS DQ Student records approval queue opened');
await page.locator('[data-act=apprOne][data-m=returned]').first().click({timeout:5000});await page.locator('#mReason').fill('Correct receiving admission number');await page.locator('#mYes').click();await page.waitForTimeout(600);
assert.equal((await state()).transfers[0].status,'sent');console.log('PASS DQ returned to receiving school');await go('c-maple','transfers');await page.locator('[data-act=acceptTfr]').first().click({timeout:5000});await page.locator('#aAdm').fill('B9877');await page.locator('form[data-form=acceptTfr] button.btn.p').click();await page.waitForTimeout(500);
await go('hq','approvals?at=stu');await page.locator('[data-act=apprOne][data-m=approved]').first().click({timeout:5000});await page.locator('#mReason').fill('Verified receiving register');await page.locator('#mYes').click();await page.waitForTimeout(500);s=await state();assert.equal(s.req.status,'Transferred');assert.equal(s.transfers[0].status,'approved');assert.equal(s.students.length,1);assert.equal(s.students[0].admNo,'B9877');assert.equal(s.students[0].status,'On roll');console.log('PASS receiver re-allotted; DQ approved; correct number on roll');
await page.setViewportSize({width:390,height:844});for(const [u,h] of [['c-cedar','waiting?tab=tfr'],['c-maple','transfers'],['hq','approvals?at=stu']]){await go(u,h);assert.match(await page.locator('body').innerText(),/Strength Portal/);console.log('PASS mobile viewport 390 × 844:',u);}
assert.deepEqual(errors,[]);console.log('BROWSER PASS — no uncaught page errors');
}finally{await browser.close();server.close();}})().catch(e=>{console.error(e);server.close();process.exit(1)});
