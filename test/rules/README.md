# Firestore production security-rules tests

This suite targets the owner's supplied production rules merged with the v6.1.0 transfer lifecycle. It verifies 84 checks using synthetic school, student, staff, HR and fee records: normal role restrictions, access locks, ordinary approvals and transfers, explicit external intake, source verification, rejection/re-allotment, an atomic 11-document DQ completion, no linked reversal, and the retained full-backup restore window.

```bash
npm install -g firebase-tools@13
cd test/rules
npm ci
npm test
```

Expected: RESULT: 84 passed, 0 failed. Permission-denied messages for negative tests are intentional. The emulator project is demo-sp; no live Firebase data is used.
