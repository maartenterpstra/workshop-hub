# Check of abstracts, reviewer panels and emails + remove Federico Mastroleo (Mayo address)

## What the check found (live data, 30 Nov)
- 54 real abstracts plus the demo example; none withdrawn.
- Every abstract has 5 active reviewers; no declines yet; no reviews submitted yet.
- No reviewer is an author on an abstract they review (0 conflicts).
- Workload is even: every reviewer has 6–8 abstracts (the demo counts as one).
- Sessions: Segmentation & Registration 14, Implementation/QA/Ethics 11, Clinical Predictions 9, Foundation Models 9, Dose & Adaptive 7, Reconstruction & Synthesis 5. With max 5 talks per session, the committee will need to move or reject in the bigger sessions — there are plenty of good candidates.
- Abstract #1 has no figure (older submission from before the figure rule). All abstracts have a PDF and are within the 600-word limit.
- No panel is confirmed yet, so no reviewer has received a "reviews are open" email yet. That email only goes to reviewers on confirmed panels, so whoever is on a panel at confirmation time gets it.

## Problem with Federico Mastroleo
He has two reviewer accounts:
- mastroleo.federico@mayo.edu — never signed in, 7 abstracts (#10, 11, 14, 30, 31, 34, 47)
- fed.mastroleo@gmail.com — signed in, 7 abstracts
Abstract #30 even has him twice, so it really has only 4 different people.

## Change
1. Take the reviewer role away from the Mayo account and remove its 7 assignments (none have a review yet).
2. Give those 7 places to other reviewers, matching the abstract's session first and then the lightest workload, never an author, never someone already on that panel. The Gmail account keeps its own 7 (not doubled to 14).
3. Re-check: every abstract has 5 distinct reviewers, 0 author conflicts, Mayo address receives nothing.
4. Dry-run the "Reviews are open" email preview to confirm the recipient list contains fed.mastroleo@gmail.com and not the Mayo address.

## Technical details
- Data change via SQL: delete review_assignments for the mayo user id, delete its user_roles 'reviewer' row (account itself kept, so his sign-in history stays; he just stops being a reviewer). Replacement picks reuse the topic-match + lowest-load logic; trg_guard_reviewer_not_author still applies.
- Email check uses notify-reviewers dryRun (no send).
