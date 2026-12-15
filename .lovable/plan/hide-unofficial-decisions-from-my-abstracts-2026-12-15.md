# Hide unofficial decisions from My abstracts

## What is happening now

Regular authors cannot see draft or un-emailed decisions — those are already blocked until decision emails are sent from the SOC page. However, two gaps exist:

1. **My abstracts shows draft decisions to authors who also have SOC or admin access.** The My abstracts page loads decisions without checking whether they have been officially sent, so anyone with SOC or admin permissions sees provisional decisions and the presenter panel on their own or co-authored abstracts right away.
2. **Presenter changes unlock too early.** The presenter-change action checks only whether decisions are confirmed on the SOC page, rather than whether the decision has been officially sent to the author.

## What will change

- **My abstracts page:** Show a committee decision, note, feedback, and presenter-change panel only after that abstract's decision has been officially sent from the SOC page (`emailed_at` is set). Until then, the abstract appears simply as submitted, for every user including SOC members and admins.
- **Presenter changes:** Require the decision to be officially sent before an author or co-author can change the presenter (admins can still adjust presenters when needed).
- **Verification:** Add a small unit test for the author-facing decision filter and confirm that regular authors and SOC/admin co-authors see no decision on My abstracts while decisions are still drafts or only confirmed.

## Technical details

- Update `src/pages/MyAbstracts.tsx` to filter the `abstract_decisions` query with `.not("emailed_at", "is", null)` (and extract a small pure helper or guard so only sent decisions populate the page's decision map).
- Add a database migration updating `public.set_presenter(uuid, uuid, jsonb)` so non-admin callers require `d.emailed_at IS NOT NULL` in addition to `d.confirmed_at IS NOT NULL` and `d.decision = 'oral'`.
- Add a unit test in `tests/` covering that draft and confirmed-but-unsent decisions are excluded from author display while sent decisions are shown.