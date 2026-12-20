# Onboard a new school (reusable checklist)

The **same app** serves everyone — you don't build a separate copy per school. A
school's people install the build you already use and sign in with accounts **you**
create. Their role + school decides what they can see and do. With the hardened
security rules deployed, a school's staff can only read/write **their own
school's** student records and strength figures.

Repeat this list for each school.

---

## One-time (first setup only)

1. **Deploy the security rules.** In the Firebase console → **Firestore Database →
   Rules**, paste `firestore.rules` and **Publish** (or `firebase deploy --only
   firestore:rules`). Do this before giving anyone real access.
   - *Roll back any time:* keep a copy of the previous rules; re-paste + Publish to
     revert instantly. Rule changes take effect in seconds and don't touch data.

## For each new school

2. **Add the school** — in the app: **Setup → Schools → Add**. Note its **school
   code** (e.g. `CEDAR`); that code is what ties a user to the school.

3. **Create the school's user accounts** — **Setup → Users/Staff → Add**. For each
   person set:
   - **Name** and **login email** (or username the app turns into an email),
   - a temporary **password**,
   - **Role**:
     | Role | Can do |
     |---|---|
     | **principal** | See & manage **their own** school's data |
     | **clerk** | Day-to-day entry for **their own** school |
     | **teacher / staff** | Limited, own-school |
     | **viewer** | Read-only (set *stuView* if they should see student records) |
     | **hq** | See & manage **all** schools |
     | **superadmin** | Everything (that's you) |
   - **School**: the school's code (use **ALL** only for HQ/superadmin).

4. **Send them the app.** Give the download link (don't send the APK over WhatsApp —
   it corrupts it):
   - **Android:** open the release link in the **phone's browser**, download, then
     *allow install from unknown sources*.
   - **Windows:** the installer `.exe` (or portable zip).
   - **Or** just give them the **web-app URL** — same database, nothing to install.

5. **They sign in** with the account you made → they're live and syncing with you
   in real time. A clerk at `CEDAR` sees and edits only `CEDAR`; you (and HQ) see
   everyone.

6. **Verify isolation (recommended once):** sign in as the new clerk and confirm
   they see only their school, and cannot open another school's student records.

---

## Good to know

- **No per-school app.** Difference between people = their login, not a different
  download.
- **Strength totals are shared** org-wide (everyone sees the organisation's figures
  for context), but a school can only **edit its own** figures and **only its own**
  student records — enforced by the database rules, not just the screens.
- **Removing access:** set a user **inactive** (or delete them) in Setup → Users.
  They lose access immediately on next sync.
- **One account per person.** They can use it on laptop + phone at once; it all
  syncs (see `docs/SYNC.md`).
