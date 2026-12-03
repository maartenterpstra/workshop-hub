# Reviewer–author conflicts and reassignment history

## What I found
- No reviewer is assigned to an abstract where their email matches the submitter or a listed author.
- One match by name: Konrad Stawiski reviews abstract #57, which lists him as an author under a different email address (his reviewer email is konrad.stawiski@umed.lodz.pl). The current check compares only emails, so it missed him.
- 3 assignments were declined earlier because of a conflict.

## Steps
1. Reassign #57: remove Konrad Stawiski's assignment (any draft or notes are kept private and no longer visible to him) and give it to the eligible reviewer with the lightest load, so #57 keeps 5 reviewers.
2. Widen the conflict check so it also catches a matching author name (case- and accent-insensitive), not only email. This applies to new assignments and replacements.
3. Add a reassignment history to the Admin assignments page and to each abstract on the SOC page, one line per change, for example: "3 Dec 2026 12:54 — Konrad Stawiski → Jane Doe (reason: is an author) by Matteo Maspero".
4. Highlight assignments that need reassigning: an orange "Needs reassignment" badge with the reason (author conflict, declined, removed reviewer), plus a filter to list only those.

## Technical details
- New table review_assignment_history (abstract_id, old_reviewer_id, new_reviewer_id, reason, changed_by, changed_at); admin/SOC read only, written by reassign_review(), decline_review() and the conflict auto-swap. Backfill the 3 earlier declined rows.
- Name conflict helper in private schema used by trg_guard_reviewer_not_author and the replacement picker.
- Reviewers never see history (blinding kept).
- Tests for the name-matching rule in tests/.
