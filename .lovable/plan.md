# Move Marianna's and Niklas Wahl's open reviews to the Test reviewer

## What will move
The Test reviewer account (matteo.maspero.it@gmail.com) takes over 11 open reviews:
- Marianna Sijtsema: #92 (her other 11 are already submitted)
- Niklas Wahl: #8, #21, #23, #35, #38, #55, #62, #69, #83, #84, #95

None of them have a saved draft, so nothing written gets lost. The Test account isn't an author on any of them and isn't on any of these panels yet. The practice abstract stays as it is.

## How
- Each review is handed over with the existing reassign action. That keeps the confirmed panels and writes a history line ("Reassigned to Test reviewer at organiser's request") for every abstract, so admins and the committee can see it.
- Marianna and Niklas no longer see these abstracts. Marianna keeps her 11 submitted reviews.
- No emails are sent.

## Check afterwards
- Test has 11 open reviews, Niklas has 0 and Marianna has 0.
- Each of the 11 abstracts still has 5 reviewers and a history line.

## Technical details
Run `reassign_review(assignment_id, 'e0ce25bd-01a1-4791-8fb6-2830bd9110a1')`, or do the matching update and insert into review_assignment_history, for these 11 pending assignment ids. The Test account is in private.backup_reviewers, so auto-assignment skips it, but picking it by hand is allowed.
