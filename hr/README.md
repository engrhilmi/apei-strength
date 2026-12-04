# APEIs HR module — deployment and security notes

The module is published as a separate static route at `/hr/`, linked from the existing portal's account menu for Super Admin, HQ and Principals.

## Prototype functionality
- Teacher database, with campus list read from the existing `schools` collection
- External applicant CV register
- Private CV upload/download using Firebase Storage SDK (no public download URL stored)
- Vacancy register
- Performance and potential assessments with HQ approve / return actions
- Separate HQ-only confidential remarks collection
- Criteria-based matching and CSV reporting

## Existing identity model
The HR page reuses the existing Firebase Authentication project, existing `users/{uid}` records, role values (`superadmin`, `hq`, `principal`) and the `school` code on Principal profiles.

## Do not put live personnel data into this module until security is deployed and tested
GitHub Pages only serves static files. Firestore and Storage security rules enforce access; hiding buttons or tabs is not security.

1. Review `firestore.hr.rules` and merge its HR collection matches into the current Firestore rules in Firebase Console. Do not replace existing rules wholesale.
2. Review `storage.hr.rules` and merge its `hr-cvs` match into current Storage rules. Do not replace existing rules wholesale.
3. Test with separate Super Admin, HQ, Principal A, Principal B and unauthorised accounts. Confirm Principal A cannot read or write Principal B records and cannot read applicant CVs or confidential notes.
4. Test Storage upload and download with PDF, DOC and DOCX files; reject files above 10 MB and all other content types.
5. Confirm the exact school codes in `schools` match the `school` field in each user's `users/{uid}` profile.
6. Only then merge the pull request and enter real data.

## Known remaining work before production
- Validated Excel import and bulk update tools
- Full multi-level staffing / recruitment approval workflow and immutable audit trail
- Private service-record attachments and document retention controls
- Complete role/permission administration and management reporting
- CV parsing and structured qualification / experience extraction with human verification
- Backups, restore testing, retention policy and privacy notice
- Security review and browser/device testing

The matching score is decision support only. It must never automatically reject an applicant or decide a teacher's promotion, transfer, or separation.
