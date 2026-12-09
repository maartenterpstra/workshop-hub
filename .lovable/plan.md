# Reviewer visibility audit — findings and follow-up

## Findings (checked 9 Dec 2026)
- Every active abstract, including the late ones (#93, #94, #95 and the replaced #8), has a confirmed reviewer panel with at least 5 reviewers, so all assigned reviewers can see them.
- No reviewer has an assignment that is hidden from them.
- 9 reviewers have finished everything (e.g. Gustafsson, Kurz, Blocker, Wahid, Kamath, Hurkmans, Kadhim, Haraldsson, van der Bijl). Several others are close (10/12, 10/10).
- 22 reviewers have not submitted any review yet. This is the real reason totals look low.
- Abstract #95 (Lucía) has not been ticked as anonymity-checked. It is still visible to reviewers; 1 of 5 has reviewed it.

## Proposed steps
1. Tick #95 as anonymity-checked (you already chose to keep the self-citation).
2. Send a reminder through the existing reviewer-notification email to reviewers with unfinished reviews, showing how many they have left and the 15 December 12:00 deadline. Preview first, then send.

## Technical details
- Visibility depends on reviewers_confirmed_at and active review_assignments; the anonymity tick does not affect visibility.
- Reminder uses notify-reviewers (dry-run preview, one send per subject per reviewer per 24h, shared daily budget).
