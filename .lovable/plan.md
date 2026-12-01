# Take the test account off real reviews

## What I found
- matteo.maspero.it@gmail.com has the reviewer role and is assigned 11 real abstracts: #12, 17, 20, 33, 50, 54, 61, 80, 82, 86 and 93, plus the example abstract.
- He has no submitted reviews and no saved drafts, so nothing is lost.
- The automatic reviewer picker would choose him again for any new or replacement assignment.

## Steps
1. Mark this account as a backup reviewer. He keeps the reviewer role, so he can still open the review page and the example abstract for testing.
2. Change automatic reviewer picking (for new abstracts and for replacing a declined reviewer) to skip backup reviewers. You can still pick him by hand when you replace a reviewer.
3. Take his 11 real assignments away. For each abstract, add the best replacement: someone with matching expertise and the lightest load, who is not already on that panel and is not an author. Every abstract keeps five reviewers.
4. All these panels are already confirmed, so each new reviewer sees the abstract straight away on their review page. No emails are sent automatically.
5. Check the result: no real abstracts left on the test account, five reviewers on each of the 11 abstracts, and no author conflicts. I'll then list who replaced him on each abstract and the new load per reviewer.

## Open point
- You may want to tell the new reviewers. You can use "Notify reviewers" afterwards; it sends at most one email per reviewer per day.

## Technical details
- New private table private.backup_reviewers (user_id). It isn't in the public schema, so the app can't read or change it directly.
- private.assign_reviewers_for_abstract() and private.pick_replacement_reviewer() gain `NOT EXISTS (backup)`. reassign_review with an explicit reviewer stays as it is.
- Data step: delete his assignments on non-demo abstracts, then insert pick_replacement_reviewer(abstract) for each.
