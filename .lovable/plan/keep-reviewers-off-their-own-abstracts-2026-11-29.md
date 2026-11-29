# Keep reviewers off their own abstracts

## What I found
Right now nothing stops a reviewer from being assigned to an abstract they wrote. Four current assignments are conflicts, where the reviewer's email appears in the abstract's author list:
- Abstract #4: kareemwahid111@gmail.com
- Abstract #13: t.janssen@nki.nl
- Abstract #18: n.m.sijtsema@umcg.nl
- Abstract #19: mastroleo.federico@mayo.edu

## What changes
1. **Automatic assignment** (round-robin at submission) skips any reviewer who submitted the abstract or whose email matches one of its listed authors, ignoring upper/lower case.
2. **Manual assignment** on the Reviewer assignments page: these reviewers drop out of the "add reviewer" list for that abstract.
3. **Reassignment** after a reviewer declines also skips the abstract's authors.
4. **Database safety net**: a check that refuses any assignment where the reviewer is an author, however it is added.
5. **Existing conflicts**: the four assignments above are removed, and each abstract gets a replacement reviewer with matching expertise and the lowest workload. Before anything is removed, the assignments page shows a red "Author conflict" label so you can see them first.
6. **Author list edits**: if an author later adds a co-author who is already assigned as reviewer, that assignment is flagged as "Author conflict" on the assignments page for an admin to replace.

## Technical details
- New `private.is_reviewer_author(_abstract_id, _reviewer_id)` (security definer): `submitted_by = reviewer` OR `lower(abstract_authors.email) = lower(auth.users.email)`.
- Update `assign_reviewers_for_abstract` and `reassign_review` to exclude these candidates.
- BEFORE INSERT/UPDATE trigger on `review_assignments` raising "Reviewer is an author of this abstract".
- Data fix: delete the 4 conflicting assignments (only if they have no submitted review) and call reassignment to replace them.
- `AdminAssignments.tsx`: load author emails per abstract, filter candidates, show conflict badge.
- Unit test in `tests/` for the candidate filter.
