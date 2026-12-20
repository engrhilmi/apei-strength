import { initializeTestEnvironment, assertFails, assertSucceeds } from "@firebase/rules-unit-testing";
import { doc, getDoc, setDoc, deleteDoc, collection, getDocs, query, where } from "firebase/firestore";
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
});

const sa    = te.authenticatedContext("sa").firestore();
const hq    = te.authenticatedContext("hq").firestore();
const cedar = te.authenticatedContext("cedar").firestore();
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

await te.cleanup();
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
