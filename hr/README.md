# APEIs HR module — deployment and security notes

The module is published as a separate static route at /hr/, linked from the existing portal's account menu for Super Admin, HQ and Principals.

## Prototype functionality
- Teacher database, with campus list read from the existing schools collection
- CSV bulk import with required-field, campus, designation and duplicate-employee-ID validation; template download and preview before insertion
- External applicant register
- Private applicant CV upload/download
- Private teacher service-record upload/download
- Vacancy register and explainable criteria-based matching
- Performance/potential assessments with HQ approve / return actions
- Principal → HQ → Super Admin staffing request workflow with recorded review remarks
- Separate HQ-only confidential remarks collection
- Append-only HR activity audit log and HQ audit view
- CSV export for the teacher register

## Existing identity model
The HR page reuses the existing Firebase Authentication project, existing users/{uid} records, role values (superadmin, hq, principal) and the school code on Principal profiles.

## Do not put live personnel data into this module until security is deployed and tested
GitHub Pages only serves static files. Firestore and Storage security rules enforce access; hiding buttons or tabs is not security.

1. Review firestore.hr.rules and merge its HR collection matches into the current Firestore rules in Firebase Console. Do not replace existing rules wholesale.
2. Review storage.hr.rules and merge its hr-cvs and hr-service-records matches into current Storage rules. Do not replace existing rules wholesale.
3. Test with separate Super Admin, HQ, Principal A, Principal B and unauthorised accounts. Confirm Principal A cannot read or write Principal B records and cannot read applicant CVs or HQ-only confidential notes.
4. Test Storage upload/download with PDF, DOC and DOCX files; reject files above 10 MB and all other content types. Browser downloads may also require the Firebase Storage bucket's CORS policy to permit the GitHub Pages origin.
5. Confirm exact school codes in schools match the school field in each users/{uid} profile.
6. Only then merge the pull request and enter real data.

## Still to complete before full production
- XLSX import, historical-data reconciliation and bulk record-update tooling
- Expanded recruitment-specific approval routing and configurable approval matrices
- CV parsing and structured qualification/experience extraction with human verification
- Expanded analytics, backups/restore tests, retention policy, privacy notice and security review
- Browser/device testing and operational sign-off

Matching is decision support only. It must not automatically reject candidates or decide promotion, transfer or separation.
