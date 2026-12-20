# Firestore security-rules tests

Proves the per-school isolation in `firestore.rules`: a school-scoped user
(clerk/principal/staff) can only read/write their own school's students,
student-index and strength figures; super-admin and HQ keep full access; shared
strength totals stay readable; anonymous access is denied.

## Run it

Needs the Firebase CLI and a JDK (11–21 works with firebase-tools 13.x):

```bash
npm install -g firebase-tools@13
cd test/rules
npm install
npm test
```

The emulator starts, the rules are loaded, and the assertions run. Expect
`RESULT: 21 passed, 0 failed`. (The `PERMISSION_DENIED` lines in the output are the
denials the tests *expect* — they are successes, not errors.)
