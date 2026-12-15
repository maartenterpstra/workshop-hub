# Decision save error on the SOC page

## What I found

The error is not a fault in saving decisions in general: 50 decisions are stored, 27 of them rejections, the latest at 15:06 UTC today.

It appears only on abstracts where the signed-in admin is the submitter or is listed as an author by email. This is the rule you asked for earlier: nobody decides on their own work, the other admin does. The database refuses the save, and the page shows the raw database message instead of explaining it.

Abstracts affected, all still without a decision:

- Matteo Maspero: #16, #19, #72, #73 (to be decided by Maarten Terpstra)
- Maarten Terpstra: #29 already has a decision, so nothing is open on his side

A second, quieter problem on the same path: "Confirm all" skips an admin's own abstracts without saying so and still reports "Decisions confirmed and locked".

## Proposed changes

1. Mark own abstracts in the decisions list
   - Show a badge "Your abstract: decided by the other admin" on those rows.
   - Disable the decision choice and the note field on those rows, so the save is never attempted.
   - The category selector stays usable, as agreed.

2. Clear message as a fallback
   - If the database still refuses a save for this reason, show "You are an author of this abstract; the other admin must decide it" instead of the raw message.

3. Honest confirmation
   - "Confirm all" confirms the abstracts the admin is allowed to confirm and then reports how many were confirmed and which numbers are left for the other admin.
   - The "all confirmed" state is reached only when every abstract is really confirmed.

4. Small summary line above the list
   - "4 abstracts wait for Maarten Terpstra: #16, #19, #72, #73", shown only when there are any.

Nothing changes in who may decide what. No decisions, scores or emails are touched.

## Technical details

- Cause confirmed in the insert and update policies on `abstract_decisions`: `has_role(admin) AND NOT private.is_own_abstract(abstract_id, auth.uid())`. No policy or trigger change is needed.
- `src/components/SocDecisionsWorkflow.tsx`: compute an `ownIds` set from the signed-in user id and email against `abstracts.submitted_by` and `abstract_authors.email` (trimmed, lower-cased, same rule as `private.is_own_abstract`); use it to disable the row controls, render the badge and the summary line.
- `saveDecision`: map error code `42501` to the friendly message.
- `confirmAll`: skip `ownIds`, add `.select("abstract_id")` to each update to detect rows the database did not change, and report confirmed versus remaining counts.
- Put the own-abstract match in a small pure helper in `src/lib/` with a test in `tests/` (submitter match, email match with case and spaces, no match).
- Check: tests, build entry, and the SOC page signed in as an admin to see the badge and disabled controls on #16, #19, #72, #73.

## Alternative, if you prefer

If you want to decide your own four abstracts yourself after all, the rule would have to be lifted in the database. I do not recommend it, because it reopens the security finding fixed earlier.
