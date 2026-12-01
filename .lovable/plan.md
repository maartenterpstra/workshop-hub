# Keep reviewer feedback when switching tabs, and save drafts

## Cause (confirmed in the code)

When a reviewer comes back to the review tab, the sign-in session refreshes itself. The review page reloads all its data every time the signed-in user object changes, even when it is the same person, and that reload overwrites everything typed but not yet submitted with what is stored (empty, for a new review). Personal notes survive only because they are saved on leaving the field.

## Fix

1. **Stop the wipe**: the review page reloads only when a different person signs in, not on a session refresh. Typed text stays when switching tabs.
2. **Autosave drafts**: scores, recommendation, the three feedback answers and the SOC comment are saved as a private draft a couple of seconds after typing stops, and when leaving a field. A small "Draft saved hh:mm" line shows under the form.
3. **"Save draft" button** next to "Submit review", saving without submitting.
4. On opening the page, a saved draft is loaded back into the form. Submitting works as today; the draft is then removed.
5. Drafts are not reviews: they never appear in SOC scores, exports, averages or author feedback, and do not mark the review as done.
6. The example abstract keeps saving nothing.

Optionally, I can email Tom a short reply once it is live — tell me if you want that.

## Technical details

- `src/pages/Review.tsx`: load effect depends on `user?.id` instead of `user`; merge loaded draft over the empty/existing review.
- New table `review_drafts` (assignment_id PK, reviewer_id, draft jsonb, updated_at); grants for authenticated/service_role; RLS: reviewer reads/writes only own rows on own assignments; index on reviewer_id. Deleted on successful submit.
- Debounced (≈2 s) upsert per assignment plus save on blur and the button; skipped for the demo abstract and after the review period closes.
- Small unit test in `tests/` for the draft-merge rule (draft wins over stored empty values, submitted review stays when no draft).
