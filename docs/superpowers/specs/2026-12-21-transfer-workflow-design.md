# Design — Transfer workflow overhaul (DQ gate, suspended strength, intake queues, bulk actions)

_Date: 2026-12-21 · Owner: engrhilmi · App: Strength Portal (`index.html`)_
_Status: **awaiting owner approval**_

## Intent & why
Today, inter-APEI transfers finalize too quickly — a sending clerk records a
transfer out and the −1 lands immediately; Super Admin/DQ acceptance adds the +1
immediately. There is no mandatory DQ Office check, and the two "transfer" features
are confusing on screen. The owner wants DQ Office to be the single authority that
**releases a transfer into official strength**, with a clear, suspended-until-approved
paper trail that both schools can see — so numbers never move until the move is
genuinely approved.

## Goals
1. **No official strength change on either school until DQ Office approves** an
   inter-APEI transfer. Both the −1 (sending) and +1 (receiving) are *suspended*
   until then.
2. **Both schools see a small pending note** under their strength while a transfer is
   in transit (e.g. "1 pending out — in transit" / "1 pending in — awaiting DQ"); the
   official counted figure is unchanged.
3. **Order of actions:** sending school records out → **receiving school accepts and
   allots class + section (suspended)** → **DQ approves → it enters strength**.
4. **DQ Office cannot admit/allot or directly add to strength** — DQ can only
   **Approve / Regret / Nudge (message)**. **Super Admin keeps direct-admit** (can push
   a transfer straight through at any stage).
5. **DQ on every inter-APEI transfer** (no exemptions).
6. **Parent "Transfer requests" (waiting list):** marking a request **"Approved"**
   auto-drops the child into the **1st-choice school's intake queue** for one-click
   admit (option B).
7. **Bulk select + actions** for Super Admin (and the relevant ones for DQ) across the
   transfer tabs.
8. **Rename "Void" → "Reversed"** (plainer wording for clerks), display-only.
9. **Glitch sweep:** review transfer code for other issues and report before changing.

## Non-goals / anti-goals
- **No change to stored data values/schema that would break existing records.** The
  Firestore `status:"void"` value stays; only its on-screen label changes. New transfer
  states are added, existing ones stay valid.
- Not building a brand-new unified "Intake" module (Approach B, rejected — too much new
  code touching strength).
- Not changing single-entry (non-portal) transfers on the Daily Entry tab.
- Not auto-approving anything; every release stays a human decision.
- A regretted/cancelled transfer must leave **zero** net strength effect.

## Constraints
- All development in the single `index.html`; variants via `build/` scripts; branch
  `claude/keen-carson-hj3y9j`, PR → squash-merge to main.
- Live enrolment data — each step must be boot-tested in a demo build (Playwright,
  **zero page errors**) before the next, and shipped as its own small PR.
- Keep per-school isolation (`firestore.rules`) intact.

## Approach chosen — A: extend the existing state machine
Reuse the current `transfers` collection, its status flow, and the approvals
framework rather than building a new module.

**New/!reordered inter-APEI transfer states:**
```
sent          sending school recorded out; −1 SUSPENDED (not counted); pending note shown
school_accepted  receiving school accepted + allotted class & section; still suspended
approved      DQ approved → −1 applied at sender, +1 applied at receiver (now counted)
regretted     DQ (or SA) rejected → no net strength change; child back on roll at sender
```
- **Suspension:** the sending "out" and receiving "in" are held as *pending* entries
  (reuse the existing pending/`accept_wait` + approval-item plumbing) and only applied
  to strength on `approved`. This extends the current `accept_wait` mechanism so it also
  defers the sender's −1 (today the −1 is immediate — this is the main sending-side
  change).
- **Pending note:** a small, muted line under each school's strength figure summarising
  its in-transit items (count out / count in). Driven off the suspended transfers for
  that school; no effect on the counted number.
- **Two queues:** receiving school sees "Incoming transfers — accept & allot"; DQ sees
  "Accepted by school — awaiting approval." Both reuse the existing `tIn`-style region
  rendering.
- **Role rules:** remove the DQ/HQ auto-complete branch in `acceptTfr` so DQ no longer
  finalizes; only Super Admin bypasses. DQ actions: Approve / Regret / Nudge.
- **Parent requests (`tfrapps`):** on status → "Approved", create a lightweight intake
  item for `choice1` that appears in that school's intake queue; one-click admit does the
  normal `+1`. (This queue can be the same "Waiting for admission" list.)

Why A over B: meets every goal with the smallest diff and the least new code touching
strength, and keeps all existing transfer rows valid.

## Build order (each its own PR, demo-tested, zero JS errors)
1. **"Void" → "Reversed"** — rename the Super Admin button + status tag + related hints;
   tooltip "No longer counted; kept in the log for the record." Display-only; stored
   value unchanged. _(Safe, independent.)_
2. **Inter-APEI DQ gate + suspension** — defer both −1/+1 until DQ `approved`; reorder so
   receiving school accepts & allots first (suspended); add the pending notes; DQ loses
   admit (Approve/Regret/Nudge); SA keeps direct-admit; the two queues.
3. **Parent-request "Approved" → intake queue** — one-click admit at the 1st-choice
   school.
4. **Bulk select + actions** — tick many rows: DQ *Approve selected* / *Regret selected*;
   SA *Admit/Approve selected*; parents' list *Approve → queue selected*.
5. **Glitch sweep** — read the transfer code, list any other issues found, fix only after
   owner sees the list.

## Left to the builder (my calls unless owner says otherwise)
- Exact status string values (`school_accepted`, etc.) and labels.
- Exact wording/placement of the pending note (muted line under the strength KPI).
- "Nudge" = a message/announcement from DQ to the receiving school (reuse existing
  messaging); no new strength effect.
- Which roles see which bulk buttons (SA: all; DQ: Approve/Regret; clerk/principal:
  accept & allot, admit from own school's queue).
- Backward handling: existing `pending`/`accept_wait` rows map to the nearest new state.
