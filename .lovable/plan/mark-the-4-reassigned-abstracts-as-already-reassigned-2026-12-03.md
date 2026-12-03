# Mark the 4 reassigned abstracts as already reassigned

## What the data shows
All 4 abstracts with a removed reviewer already have a full panel, so they were replaced. Only #57 has the replacement recorded; the other three show "not yet reassigned" because the history line has no replacement name.

| Abstract | Removed reviewer reason | Replacement (newest assignment after removal) | Active reviewers |
|---|---|---|---|
| #15 | abstract of our group | Marco Fusella (2 Dec) | 5 |
| #31 | my own abstract | Cecile Wolfs (3 Dec) | 5 |
| #72 | institution hosted challenge | Marcel Nachbar and Stephanie Tanadini-Lang (1 Dec) | 6 |
| #57 | reviewer is an author | Lukas Zimmermann (recorded) | 5 |

#72 has one reviewer more than needed (6).

## Steps
1. Fill in the replacement on the history lines for #15 (Marco Fusella), #31 (Cecile Wolfs) and #72 (Marcel Nachbar), so the Admin and SOC pages show them as reassigned.
2. Add a second history line for #72 naming Stephanie Tanadini-Lang as an extra reviewer, so the sixth reviewer is explained.
3. Make the "not yet reassigned" label appear only when the abstract really has fewer than five active reviewers, so a missing record never hides a completed swap.
4. Check the Admin and SOC history in the browser.

## Technical details
- Data update on review_assignment_history.new_reviewer_id for the three rows; insert one row for #72 (old null, new Tanadini-Lang, reason "Extra reviewer added").
- get_reassignment_history() / UI: compute status from active reviewer count instead of only new_reviewer_id.
