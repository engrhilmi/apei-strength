# Firestore security-rules tests

Proves the per-school isolation in `firestore.rules`: a school-scoped user
(clerk/principal/staff) can only read/write their own school's students,
student-index and strength figures; super-admin and HQ keep full access; shared
strength totals stay readable; anonymous access is denied. The added cases cover the linked request lifecycle, rejection of direct internal admissions, source/receiver role restrictions and DQ return/re-allotment/approval.

## Run it

Needs the Firebase CLI and a JDK (11–21 works with firebase-tools 13.x):

```bash
npm install -g firebase-tools@13
cd test/rules
npm ci
npm test
```

The emulator starts, the rules are loaded, and the assertions run. Expect
`RESULT: 39 passed, 0 failed` (21 existing isolation checks + 18 linked-transfer lifecycle and transaction checks). (The `PERMISSION_DENIED` lines in the output are the
denials the tests *expect* — they are successes, not errors.)
