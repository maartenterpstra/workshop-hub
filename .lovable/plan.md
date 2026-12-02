# Clarify the deadlines on the SOC page

The "Revision deadline (Amsterdam)" field on the SOC page sets when authors told to revise must send their updated abstract (default 8 January 2027). It is not the reviewer deadline. The reviewer deadline is already 15 December 2026, 12:00 Amsterdam time, everywhere it is used.

## Changes
1. Rename the field to "Author revision deadline (Amsterdam)" and add a short hint under it: "For abstracts marked Revise. Sent to authors in the decision email."
2. Next to it, show the reviewer deadline as read-only text: "Reviewer deadline: 15 December 2026, 12:00 (Amsterdam)", taken from the same saved setting the review page uses.
3. Keep the author revision default at 8 January 2027, 12:00. No decisions have been confirmed yet, so no author has received a date.

## Technical details
- `src/components/SocDecisionsWorkflow.tsx`: change the label text, add the hint, and read `reviewClosesAt` from `useAppConfig()`. Format it with the existing Amsterdam date formatter.
- No database or email changes.
