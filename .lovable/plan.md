# Review progress summary on the Assignments page

At the top of the admin Assignments page, under the "Reviewer assignments" title, add a summary card:

- **Reviews:** "227 of 507 reviews submitted (45%)" with a progress bar.
- **Reviewers:** "17 of 48 reviewers finished (35%)" and "31 still need to finish".
- The numbers update when the page loads, using the same data as the per-abstract "N of M reviewed" lines.

What counts:
- Only real abstracts: the practice (demo) abstract and withdrawn abstracts are left out.
- Conflict declines are left out of both the total and the done count.
- A reviewer counts as finished when they have reviewed all of their assigned real abstracts. Reviewers with no assignments are not counted.

## Technical details
- `src/pages/AdminAssignments.tsx`: add one `useMemo` computing totals from `abstracts` (filter `abstract_number != null`, not withdrawn; assignment status `done` vs `pending`, skip `declined_coi`), plus per-reviewer finished/unfinished counts. Render a `Card` with two `Progress` bars above the existing list.
- Put the counting in a small pure helper `src/lib/reviewProgress.ts` with a test in `tests/reviewProgress.test.ts`.
