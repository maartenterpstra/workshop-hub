# Let the SOC freely reassign abstract categories

## Current state
- The SOC Decisions view already offers all six sessions, including categories the authors did not suggest.
- The category selector becomes read-only once that abstract's decision is confirmed.
- The database prevents a primary category from matching the stored second-choice category, which can block a move to that second choice.

## Changes
- Keep the category selector available to SOC members and admins before and after decisions are confirmed or emailed; changing a category must not unlock or alter the decision.
- Allow selection of any of the six categories, regardless of the author's first or second suggestion.
- Preserve the author's original primary category and continue showing “Moved from …” after reassignment, including across multiple moves.
- Immediately regroup and re-rank the Decisions list, refresh per-session talk counts and use the reassigned category when proposing a schedule.
- Keep oral/online/rejected decisions admin-only and leave reviews, scores, authorship, schedule publication and notification emails unchanged.

## Technical details
- Update `SocDecisionsWorkflow.tsx` so only the decision and note controls use the confirmation lock; the category control does not.
- Make the category update handle the existing `abstracts_second_topic_differs` constraint when the new primary category equals the second choice, while retaining original-category tracking.
- Add focused tests for unrestricted category choices, confirmed-decision independence, repeated moves/original-category tracking and the second-choice constraint case.
- Run the test suite and verify in the SOC page that a confirmed abstract can move to an category the authors did not suggest, with counts and grouping updating and its decision unchanged.
