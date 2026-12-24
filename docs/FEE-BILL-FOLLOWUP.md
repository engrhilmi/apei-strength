# Fee bill automation — next small release

The current portal already freezes issued bills in the section/month document `feeBill/{month_school_class_section}`, holds approved charges in `feeChg`, and holds bank numbers in `feeNo`. Do not replace this logic or recalculate an issued bill from changing fee schedules. The requested exact layout is waiting for the owner's redacted sample (PDF, photo or spreadsheet).

## Proposed delivery workflow

1. Match the supplied original bank challan exactly (school header, branch/account/consumer number, unique invoice number, month, due date, pupil admission number, itemised fees, arrears, discounts, totals and required copies). Keep the existing approved fee calculation and issue/void authority.
2. Before monthly issuance, show a school/class summary of valid phone and email addresses, missing or malformed contacts, duplicate contacts and bill totals. Staff may correct parent contact records using existing permissions.
3. A responsible clerk previews the complete month and approves batch issuance. Once a frozen bill is issued, a server-side worker creates a PDF from that frozen version; use a stable invoice ID and a monotonically increasing revision number if it is reissued. Never mail unissued drafts.
4. Dispatch to the verified/consenting parent's registered mobile (owner will choose WhatsApp Business or SMS) and email. A WhatsApp Business integration requires an approved sender and template; ordinary SMS can send a protected expiring bill link rather than the PDF itself. Email attaches the PDF or a protected link. Never expose invoices through a public Firestore path. Verify recipient contact against the exact child and school; do not expose another child's bill.
5. Signed/authenticated backend checks the caller and school, reads the frozen invoice, generates PDF and queues a job with an idempotency key `school|studentId|month|revision|channel`. Use an official server-side function/worker and secret manager for provider credentials. Static GitHub Pages must never contain email/WhatsApp/SMS provider secrets. Firebase Functions deployment and provider costs/credentials require owner setup/approval.
6. In Fees → Delivery log, show queued, sent, delivered, failed, skipped (missing contact), retried and last provider response. Record actor, time, invoice revision and channel, with recipient masked. Retry failed jobs only. An optional reminder schedule may use frozen unpaid balances, with consent and opt-out controls, never duplicate the same reminder/cycle. No automatic message to an unverified number/email.

## Required before the final delivery build

- The sample fee bill (synthetic/redacted personal and bank information is fine).
- Preferred mobile channel: WhatsApp, SMS, or both.
- Owner's chosen sender/provider configuration, not secret keys posted in chat. Test against synthetic contacts / staging and explicitly authorise live dispatch.

This release does **not** send fees, does not introduce unsecured sender keys, and does not claim delivery succeeded. It preserves the existing bill generator and freezes the design decisions for the next implementation.
