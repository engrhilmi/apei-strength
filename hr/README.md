# APEIs Central HR & Talent Management module

This module is added as a separate static page at `/hr/` and linked from the existing portal's account menu for Super Admin, HQ and Principals.

## Current prototype scope
- Teacher register by campus and designation (AT, JT, MST, ST, Lecturer)
- External applicant / CV register
- Vacancy and establishment-gap register
- Performance and potential assessment records
- Explainable criteria-based matching (decision support only)
- Basic HR dashboard and CSV teacher-register export
- Uses the existing Firebase project and user profile collection

## Important: security and deployment
The page is a prototype, not yet approved for live personnel records. The portal is currently hosted on GitHub Pages, which serves public static files. Authentication in the page is not a substitute for Firestore Security Rules.

1. Review `firestore.hr.rules` against the live Firestore schema and the exact role/school values in `users/{uid}`.
2. Merge the rules into the project's existing Firestore rules; do not replace existing rules blindly.
3. Test every role using separate test accounts, including attempts to read another campus, applicant CVs and HR records directly through the Firebase SDK.
4. Only after those tests pass, deploy the branch and begin entering real personnel data.
5. CV files must be stored in a private, access-controlled storage bucket. This prototype stores a URL field only; it does not upload CV files.
6. Management-confidential remarks must be kept in the separate `hr_confidential` collection and must never be embedded in teacher records visible to Principals.

## Login
The module uses the existing Firebase Authentication project and maps a portal username to `username@apeis.local`, consistent with the existing portal's login convention. It checks the existing `users/{uid}` profile and active status.

## GitHub Pages
The main portal links to `hr/`. The branch can be previewed after GitHub Pages is configured to publish this branch or after a pull request is merged. Do not merge until Firestore rules and role-based access tests are complete.
