# Close abstract submission

## Current state (checked)
- The deadline is set to 1 December 2026, 12:00 Amsterdam time, and that time has passed.
- The database already refuses new abstracts and author edits after the deadline, so nobody can submit or change an abstract any more.
- The last abstract came in at 11:56. The only change after 12:00 was an admin's anonymity check on abstract #36. No author made it.

## Proposed steps
1. Leave the deadline as it is. Submission is already closed.
2. Sign in as a test author and check in the browser that the submit page shows the "closed" message and that the countdown on the home page shows its closed state.
3. If any page still offers a "Submit" button, swap it for a "Submissions are closed" notice. Text changes only.

## Technical details
- app_config.submission_closes_at = 2026-12-01 11:00 UTC. The RLS insert and update policies on abstracts check private.submission_window_is_open().
- Reviews close on 15 December 12:00. That date stays unchanged.
