# Fix "nobody finished their reviews"

## What I found
Nothing is wrong with the reassigned abstracts. 17 reviewers have submitted every real abstract assigned to them (e.g. Gustafsson, Kurz, Bloecker, Hurkmans, Wolfs, Sijtsema).
They still look unfinished because every reviewer also has the practice (demo) abstract assigned. It never gets a real review, so it always counts as 1 open item. Real totals: 227 reviews submitted, 280 still open.

## Changes
1. Leave the practice abstract out of every "assigned / reviewed / done" count on the admin assignments page and the reviewer status list.
2. Show a clear "All done" mark next to reviewers who finished all their real abstracts, and a done count per abstract (e.g. "3 of 5 reviewed").
3. Make sure the "unfinished reviews" reminder skips the practice abstract, so finished reviewers get no reminder.

## Technical details
- Demo abstract = abstract_number IS NULL. Filter it in AdminAssignments.tsx (load, loadPerReviewer, list) and in admin_reviewer_status() and the notify-reviewers reminder query (verify each first).
- Add a small test for the counting rule.
