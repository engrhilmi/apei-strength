# Transfer code — glitch sweep (step 5)

_Prepared 2026-12-21, after transfer-workflow steps 1–4 shipped. This is a
**review only** — nothing in this list has been changed yet. The owner asked to
see the issues first and decide which to fix._

I read the whole transfer path end to end: `buildTxOps` (suspended out),
`tfrAcceptOps` (releases −1 and adds +1 at DQ approval), `apprDecide` /
`apprApply` (the DQ decision), the `acceptTfr` modal + form (clerk accept → DQ,
Super Admin direct admit), `rejectTfr` / `cancelTfr`, the new parent-request
Admit (steps 3–4) and the new bulk actions (step 4), the transfer **load
filters**, and the strength KPI "pending DQ" note.

The suspension model itself checks out (verified earlier with the writable test
build): an inter-APEI transfer changes **no** official strength at either school
until the DQ Office approves, and Regret/Cancel/Reject leave **zero** net change.
The items below are secondary issues found around that core.

Severity: **🔴 should fix** · **🟡 worth a decision** · **⚪ cosmetic**.

---

## 🔴 1. ✅ FIXED — Operational transfer-accept could create a **duplicate student** at the receiving school
_Fixed 2026-12-21: `tfrAcceptOps` now looks up `findStuByAdm(t.to, admNo)` and, if a
record with that Adm No already exists at the receiving school, **updates** it to
On-roll (class, section, `prevSchool`) instead of inserting a second record.
Verified with the writable test build: a pre-existing record was reused (one
record, On-roll), strength +1, no duplicate, zero page errors._

**Where:** `tfrAcceptOps()` (the function that runs when the DQ Office approves
an inter-APEI transfer, and when a Super Admin admits directly).
**What happens:** it **always inserts a brand-new student record** at the
receiving school (`ops.set.push({col:"students", id:newId(), …})`). It never
checks whether a record with that Adm No already exists there. The normal daily
entry does check (`findStuByAdm`) and **reuses** the existing record.
**Why it matters:** in the **data-bank** builds (the own build and any paid
buyer who switched strength to “count the register”), strength = the number of
On-roll student records. If the receiving school had already created that child
in its data bank (e.g. typed them in in advance, or a re-admission), approval
makes a **second** On-roll record → the school is counted **+1 too high**, and
there are now two records to clean up. In the demo / counter-mode builds the
number is still correct, so this is latent until a buyer uses the data bank.
**Note:** the **parent-request Admit** path (steps 3–4) is **not** affected — it
goes through `buildTxOps`, which already reuses an existing Adm No.
**Suggested fix:** in `tfrAcceptOps`, look up `findStuByAdm(t.to, adm)` first; if
found, **update** that record (On roll, class, section, `prevSchool`) instead of
inserting a new one — mirroring what the normal entry path does.

## ✅ 2. Parent-request Admit from a **portal** current school adds +1 with no −1 at the source
**Where:** the parent **Transfer requests — seniority list** (`tfrapps`) Admit
button / bulk Admit (steps 3–4).
**What happens:** admitting a request records an **Inter-APEI Tfr In (+1)** at the
1st-choice school. If the child’s **current school is also a school in this
portal**, nothing is subtracted there — so cluster totals rise by 1 until that
school separately records the child leaving, and the movement report shows an
**APEI-In with no matching APEI-Out**.
**Why it matters:** this is correct **by design** when the child comes from
**outside** the portal (an external APEI) — they genuinely weren’t counted here
before. It is only a risk when the current school is a **portal** school and
someone forgets to record the exit there, or uses this instead of the
operational transfer. (The `tfrapps` request is an *application*; the operational
`transfers` flow is the one that moves the −1/+1 together.)
**Options for the owner to choose from:**
- (a) Leave as is — the Admit dialog already says “the sending school records the
  child leaving on their own side”. Simplest; relies on the clerk.
- (b) When the current school is a **portal** school, show a clear warning on
  Admit (“<school> is on this portal — record the transfer out there, or use
  Entry → Inter-APEI Tfr Out so the −1 and +1 move together”).
- (c) Auto-create the suspended **out** at the current portal school at Admit, so
  it goes through the same DQ-gated −1/+1 as the operational flow. Most correct,
  most work, and changes what “Admit” means.

## ✅ 3. DQ **“Return for correction”** on a transfer resets it to “waiting for acceptance”
**Where:** `apprDecide`, `type==="tfr"`, `how==="returned"`.
**What happens:** the transfer goes back to `status:"sent"`, so the receiving
school has to **Accept & allot again** (a fresh approval is raised). The class /
section the clerk had allotted is effectively discarded.
**Why it matters:** probably the intended meaning of “return”, but worth
confirming — the alternative reading is “approve with a note”. No strength
changes either way. Decide whether “Return” should (i) bounce it back to the
school to re-allot (current) or (ii) just add a remark and keep the allotment.

## ⚪ 4. ✅ FIXED — No over-capacity notice on transfer-accept / parent-admit
**Where:** Super Admin direct-accept, parent-request single Admit, parent-request
bulk Admit.
_Fixed 2026-12-21: added an `overCap(code, cl, sec)` helper and a “⚠ Section now
over capacity.” note to those three toasts (bulk Admit lists each over-capacity
section). Verified the helper flips true/false against the section cap._

## ⚪ 5. Legacy string `outTx` is not reversed on a DQ reject
**Where:** `apprDecide` reject branch only clears `pendTfr` / relies on
suspension for **object** `outTx`.
**Why it barely matters:** only transfers created **before** the DQ gate stored
`outTx` as a transaction id (string) with the −1 already applied. Those never go
through the new DQ-approval path, so this is effectively dead for current
installs. Flagged only for completeness.

## ✅ 6. “✅ Admit ticked” shows for Super Admin even when nothing is Approved
**Where:** `tfrTableHtml` bulk bar (`canAdmitBulk`).
**What happens:** the button appears for a Super Admin whenever any request row
exists; clicking it with no **Approved** rows ticked just shows a toast. Harmless;
could be hidden until at least one Approved row is present.

## ⚪ 7. A “Transferred” parent-request drops out of the default list
**Where:** `tfrOpen` (Pending / Approved only).
**What happens:** after Admit, the request leaves the default view. It’s still
there under the **Status** filter (All / Transferred). Expected, noted for
clarity.

---

### Status
**#1 and #4 are fixed in the prior version.** On 2026-12-23, the owner selected
option **2 / (c)** for #2 (integrated verified transfer) and chose existing
option **(i)** for #3 (return to receiver for new allotment). These are reflected
in the v6.1.0 final deployment package. #6 is fixed: bulk Admit only appears for eligible
Approved external requests. #5 and #7 remain unchanged. No live deployment. Completed transfers are final; start a new transfer for any later movement.
See the new v6.1.0 section in HANDOFF.md for validation limits.
