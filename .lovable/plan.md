# Reassign unfinished reviews and allow a limited late-review window

## Confirmed position
- Reviews closed on 15 December 2026 at 12:00 Amsterdam. The stored deadline and review permissions currently block further submissions.
- There are 20 unfinished real reviews to redistribute: Adrian Thummerer (10), Zoltán Perkó (8), Lukas Zimmermann (1), and Konrad Stawiski (1).
- Test has six unfinished reviews: #35, #55, #83, #84, #92 and #95. Leave its assignments and submitted reviews unchanged.
- All these reviewer panels are confirmed.
- Musti's reviewer account is Mustafa Kadhim, mustafa.i.kadhim@skane.se. Attila's is Attila Simkó, attila.simko@umu.se. Maarten's is Maarten Terpstra, m.l.terpstra-5@umcutrecht.nl; Maarten currently has admin access but no reviewer role.

## Assignment proposal
Split the 20 outstanding reviews approximately evenly, avoiding existing assignments and author conflicts:

| Replacement | Abstract numbers | New reviews |
| --- | --- | --- |
| Musti | 9, 27, 42, 57, 65, 71, 85 | 7 |
| Attila | 14, 30, 32, 44, 46, 63, 74 | 7 |
| Maarten | 23, 45, 62, 75, 79, 91 | 6 |

Recheck the live data immediately before applying this list. Do not move any review that has since been submitted. Check the full existing conflict guard, including normalised names, before making each reassignment; adjust the distribution if it rejects a proposed match.

## Implementation
1. Verify the three destination accounts can use the reviewer dashboard, including mailbox verification and password requirements. Add reviewer access to Maarten without changing his admin access. Do not bypass mailbox or password checks.
2. Reassign only unfinished real reviews to the destinations above. Preserve all submitted reviews and keep the Test assignments untouched. Keep old reviewers' private drafts private; never transfer their text to the new reviewer.
3. Record each change in the existing reassignment history, including previous reviewer, replacement reviewer and a reason stating that the original review deadline passed. Ensure both the Assignments page and SOC show the history.
4. Allow only these reassigned unfinished reviews and Test's six unfinished reviews to be completed until **15 December 2026 at 22:00 Amsterdam**. Leave the general deadline at noon and keep every other review locked. Existing completed reviews stay read-only.
5. Show the exception cutoff clearly on the affected reviewer accounts and enable their permitted draft saves, score entry and submission. The extension expires automatically at the cutoff; no scheduled job is needed.
6. Recheck the counts, assignment history, destination accounts and reviewer access after the changes. No emails will be sent.

## Technical details
- Store a narrowly scoped late-review permission per assignment, with its approved reviewer and expiry (2026-12-15T21:00:00Z). Use Lovable Cloud, not device storage.
- Enforce the exception in review insert/update permissions and assignment completion checks. Require the correct reviewer, an active confirmed non-withdrawn assignment, normal security checks and an unexpired permission. Preserve completed-review locks outside the normal window.
- Update the reviewer interface to use assignment-specific permissions rather than the global review-window flag for these exceptions. Keep public deadlines and DOI release rules unchanged.
- Reassignment must be transactional and must recheck that no submitted review exists. Use the existing author-conflict trigger; do not bypass it. The current reassign_review function is for declined assignments, so do not misuse it for these pending reviews.

## Verification
- Tests: only the permitted assignment and reviewer can submit before 22:00; reject at or after 22:00; reject unrelated assignments, withdrawn items and attempts to edit previously completed reviews. Confirm Test is excluded from reassignment and completed reviews are preserved.
- Query the final assignment and history rows, verify there are no duplicates or author conflicts, and reconcile review-progress counts.
- Check affected reviewer and admin screens in the running app if authenticated access is available. Report any screens that cannot be exercised.
- Require successful project checks before completion.
