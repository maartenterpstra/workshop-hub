# Reviewer email readiness – audit result and fixes

## What the audit found
- Sending address abstracts@aiinrt.org is verified and active.
- The last 200 emails sent (12–27 Nov) were all delivered: no bounces or spam blocks.
- All 43 reviewers got the "set up your reviewer account" email. One address (S. David) failed twice on 14 Nov, but that reviewer signed in anyway on 16 Nov.
- 36 of 43 reviewers have signed in. 7 never have: Josien Pluim, Konrad Stawiski, Federico Mastroleo, Marianna Sijtsema, Stephanie Tanadini-Lang, Wouter Crijns, Ye Zhang. Their emails were delivered, so they probably haven't acted yet.
- Author confirmations, withdrawal notices, newsletter emails and decision emails all work.

## Gap that matters this week
The site can't email reviewers who have already signed in. The reviewer email button only sends to reviewers who have never signed in. Once the panels are confirmed after 1 December, you can't tell the 36 active reviewers that their abstracts are ready.

## Plan
1. Add a "Reviews are open" email to the admin reviewer panel. It goes to every reviewer with a confirmed panel and says how many abstracts they have, gives the deadline (15 Dec 12:00) and links to aiinrt.org/review. It shows a preview and a count first and sends nothing until you confirm. Each reviewer gets it once a day at most.
2. Add a "Reminder" choice that only goes to reviewers who still have reviews to do. You can use it before the 15 December deadline.
3. Show the 7 reviewers who have never signed in on the reviewer status panel, each with a "Send again" button. This uses the existing invitation email.
4. Check the daily sending limit (100 per day, 15 kept for author confirmations). 43 reviewers fit in one go. The panel shows how many sends are left before you send.
5. Test: preview the email, then send it only to the test reviewer account (matteo.maspero.it@gmail.com) and confirm it arrives.

## Technical details
- New mode in `invite-reviewers` (or a new `notify-reviewers` function): admin-only. Targets are reviewers with confirmed `review_assignments`, not counting the demo abstract. Modes are `open`, `reminder` (pending reviews only) and `single`. Supports dryRun. Each send is logged in `email_log` with its own subject, and the same subject isn't sent to the same reviewer twice within 24 hours.
- The UI goes in `AdminReviewerStatus.tsx`.
- Optional: log `verify-mailbox` and `newsletter` sends in `email_log` so the daily limit counts them too.
