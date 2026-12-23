import { initializeTestEnvironment, assertFails, assertSucceeds } from "@firebase/rules-unit-testing";
import { doc, getDoc, setDoc, deleteDoc, collection, getDocs, query, where, writeBatch, updateDoc, runTransaction, increment, deleteField } from "firebase/firestore";
import assert from "node:assert/strict";
import { readFileSync } from "fs";

const te = await initializeTestEnvironment({
  projectId: "demo-sp",
  firestore: { rules: readFileSync("firestore.rules", "utf8"), host: "127.0.0.1", port: 8080 },
});

// Seed users + a couple of student docs with security disabled.
await te.withSecurityRulesDisabled(async (ctx) => {
  const db = ctx.firestore();
  await setDoc(doc(db, "meta", "setup"), { done: true });
  await setDoc(doc(db, "users", "sa"),      { role: "superadmin", school: "ALL",   active: true });
  await setDoc(doc(db, "users", "hq"),      { role: "hq",         school: "ALL",   active: true });
  await setDoc(doc(db, "users", "cedar"),   { role: "clerk",      school: "CEDAR", active: true });
  await setDoc(doc(db, "users", "maple"),   { role: "clerk",      school: "MAPLE", active: true });
  await setDoc(doc(db, "students", "s-cedar-1"), { school: "CEDAR", name: "A" });
  await setDoc(doc(db, "students", "s-maple-1"), { school: "MAPLE", name: "B" });
  await setDoc(doc(db, "strength", "CEDAR"), { d:{}, w:{}, c:{} });
  await setDoc(doc(db, "strength", "MAPLE"), { d:{}, w:{}, c:{} });
  await setDoc(doc(db, "stuIdx", "CEDAR"), { i:{} });
  await setDoc(doc(db, "stuIdx", "MAPLE"), { i:{} });
  await setDoc(doc(db, "schools", "CEDAR"), { code:"CEDAR" });
  await setDoc(doc(db, "schools", "MAPLE"), { code:"MAPLE" });
  await setDoc(doc(db, "tfrapps", "r1"), { curSchool:"CEDAR", choice1:"MAPLE", status:"Approved" });
  await setDoc(doc(db, "tfrapps", "r2"), { curSchool:"__other", choice1:"MAPLE", status:"Approved" });
});

const sa    = te.authenticatedContext("sa").firestore();
const hq    = te.authenticatedContext("hq").firestore();
const cedar = te.authenticatedContext("cedar").firestore();
const maple = te.authenticatedContext("maple").firestore();
const anon  = te.unauthenticatedContext().firestore();

let pass = 0, fail = 0;
async function check(name, p) {
  try { await p; console.log("  ✅", name); pass++; }
  catch (e) { console.log("  ❌", name, "—", e.message); fail++; }
}

console.log("STUDENTS — read isolation");
await check("clerk reads OWN school student", assertSucceeds(getDoc(doc(cedar, "students", "s-cedar-1"))));
await check("clerk DENIED other school student", assertFails(getDoc(doc(cedar, "students", "s-maple-1"))));
await check("clerk list query own school OK", assertSucceeds(getDocs(query(collection(cedar, "students"), where("school","==","CEDAR")))));
await check("clerk list query OTHER school DENIED", assertFails(getDocs(query(collection(cedar, "students"), where("school","==","MAPLE")))));
await check("clerk unfiltered students list DENIED", assertFails(getDocs(collection(cedar, "students"))));
await check("SA reads any student", assertSucceeds(getDoc(doc(sa, "students", "s-maple-1"))));
await check("HQ unfiltered students list OK", assertSucceeds(getDocs(collection(hq, "students"))));

console.log("STUDENTS — write isolation");
await check("clerk writes OWN school student", assertSucceeds(setDoc(doc(cedar, "students", "s-cedar-2"), { school:"CEDAR", name:"C" })));
await check("clerk DENIED create other school student", assertFails(setDoc(doc(cedar, "students", "s-maple-2"), { school:"MAPLE", name:"D" })));
await check("clerk DENIED editing other school student", assertFails(setDoc(doc(cedar, "students", "s-maple-1"), { school:"MAPLE", name:"X" })));
await check("clerk DENIED deleting other school student", assertFails(deleteDoc(doc(cedar, "students", "s-maple-1"))));
await check("SA writes any student", assertSucceeds(setDoc(doc(sa, "students", "s-maple-3"), { school:"MAPLE", name:"E" })));

console.log("STRENGTH — write isolation, shared reads");
await check("clerk reads any strength (shared)", assertSucceeds(getDoc(doc(cedar, "strength", "MAPLE"))));
await check("clerk writes OWN strength", assertSucceeds(setDoc(doc(cedar, "strength", "CEDAR"), { d:{x:1}, w:{}, c:{} })));
await check("clerk DENIED writing other strength", assertFails(setDoc(doc(cedar, "strength", "MAPLE"), { d:{x:1}, w:{}, c:{} })));
await check("HQ writes any strength", assertSucceeds(setDoc(doc(hq, "strength", "CEDAR"), { d:{y:1}, w:{}, c:{} })));

console.log("stuIdx — isolation");
await check("clerk reads OWN stuIdx", assertSucceeds(getDoc(doc(cedar, "stuIdx", "CEDAR"))));
await check("clerk DENIED other stuIdx", assertFails(getDoc(doc(cedar, "stuIdx", "MAPLE"))));
await check("clerk writes OWN stuIdx", assertSucceeds(setDoc(doc(cedar, "stuIdx", "CEDAR"), { i:{a:1} })));
await check("clerk DENIED writing other stuIdx", assertFails(setDoc(doc(cedar, "stuIdx", "MAPLE"), { i:{a:1} })));

console.log("baseline");
await check("anonymous DENIED reading students", assertFails(getDoc(doc(anon, "students", "s-cedar-1"))));

console.log("LINKED PARENT TRANSFERS — guarded lifecycle");
await check("receiver cannot complete an unlinked internal application", assertFails(updateDoc(doc(maple,"tfrapps","r1"), {status:"Transferred"})));
await check("external application still allows direct admission", assertSucceeds(updateDoc(doc(maple,"tfrapps","r2"), {status:"Transferred"})));
function startLink(as){ const b=writeBatch(as); b.set(doc(as,"transfers","t1"),{from:"CEDAR",to:"MAPLE",status:"sent",tfrAppId:"r1"}); b.update(doc(as,"tfrapps","r1"),{linkedTfrId:"t1"}); return b.commit(); }
await check("receiver cannot start source verification", assertFails(startLink(maple)));
await check("source can atomically link verified internal application", assertSucceeds(startLink(cedar)));
await check("linked request cannot be changed to another receiving school", assertFails(updateDoc(doc(cedar,"tfrapps","r1"),{choice1:"CEDAR"})));
await check("source cannot mark its own transfer accepted", assertFails(updateDoc(doc(cedar,"transfers","t1"),{status:"school_accepted"})));
function allotLink(as,approval){ const b=writeBatch(as); b.set(doc(as,"approvals",approval),{type:"tfr",school:"MAPLE",status:"pending",tfrId:"t1"}); b.update(doc(as,"transfers","t1"),{status:"school_accepted",approvalId:approval}); return b.commit(); }
await check("receiver can allot and submit linked approval", assertSucceeds(allotLink(maple,"a1")));
await check("receiver cannot approve linked transfer", assertFails(updateDoc(doc(maple,"transfers","t1"),{status:"approved"})));
const returned=writeBatch(hq); returned.update(doc(hq,"transfers","t1"),{status:"sent"}); returned.update(doc(hq,"approvals","a1"),{status:"returned"});
await check("DQ can return linked transfer",assertSucceeds(returned.commit()));
await check("receiver can re-allot returned transfer",assertSucceeds(allotLink(maple,"a2")));
// An isolated synthetic pupil and roll count stand in for the app's guarded
// transaction. No production project/database is read or written.
await te.withSecurityRulesDisabled(async ctx => {
  const db=ctx.firestore();
  await setDoc(doc(db,"students","student-tfr"),{school:"CEDAR",name:"Synthetic pupil",status:"On roll",pendTfr:"t1",admNo:"A500"});
  await setDoc(doc(db,"strength","CEDAR"),{d:{test:500}});
  await setDoc(doc(db,"strength","MAPLE"),{d:{test:400}});
});
await check("both schools' strength unchanged before final approval", (async()=>{
  assert.equal((await getDoc(doc(hq,"strength","CEDAR"))).data().d.test,500);
  assert.equal((await getDoc(doc(hq,"strength","MAPLE"))).data().d.test,400);
})());
const complete = as => runTransaction(as, async tx=>{
  const t=doc(as,"transfers","t1"), req=doc(as,"tfrapps","r1"), appr=doc(as,"approvals","a2");
  const src=doc(as,"students","student-tfr"), dst=doc(as,"students","student-tfr-in");
  const [tr, r, a, pupil, existing]=await Promise.all([t,req,appr,src,dst].map(x=>tx.get(x)));
  assert.equal(tr.data().status,"school_accepted"); assert.equal(r.data().linkedTfrId,"t1");
  assert.equal(a.data().status,"pending"); assert.equal(pupil.data().pendTfr,"t1"); assert.equal(existing.exists(),false);
  tx.update(t,{status:"approved"}); tx.update(appr,{status:"approved"}); tx.update(req,{status:"Transferred"});
  tx.update(src,{status:"Transferred out",pendTfr:deleteField()});
  tx.set(dst,{school:"MAPLE",name:"Synthetic pupil",status:"On roll",admNo:"B401"});
  tx.update(doc(as,"strength","CEDAR"),{"d.test":increment(-1)});
  tx.update(doc(as,"strength","MAPLE"),{"d.test":increment(1)});
  tx.set(doc(as,"transactions","move-out"),{school:"CEDAR",action:"APEI_OUT",tfrAppId:"r1"});
  tx.set(doc(as,"transactions","move-in"),{school:"MAPLE",action:"APEI_IN",tfrAppId:"r1"});
  tx.update(doc(as,"stuIdx","CEDAR"),{"i.a500":"Transferred out"});
  tx.update(doc(as,"stuIdx","MAPLE"),{"i.b401":"On roll"});
});
await check("receiving school cannot perform DQ's final atomic transaction",assertFails(complete(maple)));
await check("DQ completes source/destination, counts, movement logs and linked request atomically",assertSucceeds(complete(hq)));
await check("499 + 401 = 900, one active student and two movement records", (async()=>{
  const get=async(c,id)=>(await getDoc(doc(hq,c,id))).data();
  assert.equal((await get("strength","CEDAR")).d.test,499); assert.equal((await get("strength","MAPLE")).d.test,401);
  assert.equal((await get("students","student-tfr")).status,"Transferred out");
  assert.equal((await get("students","student-tfr-in")).status,"On roll");
  assert.equal((await get("transactions","move-out")).tfrAppId,"r1");
  assert.equal((await get("transactions","move-in")).tfrAppId,"r1");
  assert.equal((await get("tfrapps","r1")).status,"Transferred");
})());
await check("second approval fails without double-counting", (async()=>{await assert.rejects(complete(hq));})());
await check("source cannot reopen a completed linked transfer",assertFails(updateDoc(doc(cedar,"transfers","t1"),{status:"sent"})));
await check("DQ cannot reverse completed transfer state",assertFails(updateDoc(doc(hq,"transfers","t1"),{status:"sent"})));
await check("new transfer from current school is permitted",assertSucceeds(setDoc(doc(maple,"transfers","new-tfr"),{from:"MAPLE",to:"CEDAR",status:"sent"})));

await te.cleanup();
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
