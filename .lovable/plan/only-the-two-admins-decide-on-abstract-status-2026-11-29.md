# Only the two admins decide on abstract status

## Goal
Only admins (today: Matteo Maspero and Maarten Terpstra) can accept, reject or otherwise change an abstract's status, including abstracts they co-authored or submitted themselves. Committee (SOC) members keep everything else: viewing scores, changing the session and ticking the anonymity check, but they no longer change the status or the decisions.

## What changes for users
- Admins: can set status and draft, confirm, unlock and email decisions for every abstract, including their own.
- Committee members: see decisions read-only. The decision buttons are hidden for them, and the database blocks them too.
- Authors: no change. They still edit and withdraw their own abstract while the window is open.

## Technical details
1. Replace last turn's "SOC and admins update others abstracts" policy on `abstracts`:
   - Admin update policy with no ownership limit.
   - SOC update policy limited to other people's abstracts.
   - BEFORE UPDATE trigger on `abstracts`: if `status` changes and the caller is not an admin, not the service role and not the author withdrawing or restoring through `withdraw_abstract`, raise an error. This keeps status admin-only, whichever policy allowed the row.
2. `abstract_decisions`: split "SOC and admins manage decisions" into SOC SELECT plus admin-only INSERT, UPDATE and DELETE.
3. `schedule_slots`: unchanged (no status involved). Changing that too is still possible on request.
4. `send-author-email` function: when it sends decision emails that also set the status, require the caller to be an admin.
5. `SocDecisionsWorkflow.tsx`: show the decision dropdown and the confirm, unlock and email buttons only to admins; committee members get a read-only badge.
6. Add a test in tests/: a committee member cannot change the status, an admin can change it even on their own abstract.
7. AGENTS.md rule: abstract status and decisions are admin-only; SOC only advises.
