# Review drafts across devices, last-saved time, and editing submitted reviews

## What already works (checked)

- Drafts are stored in the database for the signed-in reviewer, so they already open on any device after sign-in.
- The database already lets reviewers change their own submitted review until 15 December 2026, 12:00 Amsterdam time, and blocks it after.

## What's missing (checked in the code)

- The "Draft saved" time only shows for saves made in the current visit; after a reload or on another device it shows nothing.
- Right after a first submit, the page doesn't remember the review was submitted, so clicking again fails instead of updating. It only shows "Update review" after a reload.
- Nothing tells a reviewer that a submitted review can still be changed, or until when.

## Changes

1. **Drafts on any device**: when the page opens, the saved draft is filled in and the line under the form reads e.g. "Draft last saved 14 Dec, 21:05 (Amsterdam time)", taken from the stored save time.
2. **Status line per abstract**: "Not started", "Draft saved <time>", "Submitted <time>" or "Submitted <time> · unsaved changes in draft <time>". The abstract buttons at the top show "draft", "submitted" or "to do".
3. **Edit after submit**: after submitting, the form stays filled in and the button becomes "Update review"; changes autosave as a draft until "Update review" is clicked. A note says "You can change this review until 15 December 2026, 12:00 (Amsterdam time)", read from the review deadline setting.
4. **Discard draft**: when a submitted review has newer draft changes, a "Discard changes" button restores the submitted version.
5. After the deadline, the form is read-only and shows the submitted version, as now.

## Technical details

- `src/pages/Review.tsx`: load `updated_at` with drafts into `draftSavedAt`; store `submitted_at` from reviews; after insert, `.select("id, submitted_at").single()` and set `drafts[aid].id`; on update, refresh `submitted_at` (set it to now in the payload so "Submitted" shows the latest change).
- Status label helper in `src/lib/reviewDraft.ts` with a unit test in `tests/` (draft newer than submit → "unsaved changes"; no draft → submitted; none → not started).
- Discard: delete the `review_drafts` row and reset the form to the stored review.
- Deadline text from `useAppConfig().reviewClosesAt` via `formatAmsterdam`. No database changes needed.
