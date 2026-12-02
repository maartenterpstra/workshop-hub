# SOC page stuck on "Loading…" and abstract #8 replacement

## What I checked
- The SOC page's data request reaches the server and succeeds quickly (all recent requests answered OK in under 0.4 s), so the server is not the cause. The page waits forever only if something goes wrong in the browser after the data arrives, or if the sign-in check never finishes. Right now the page has no error handling, so any problem leaves "Loading…" on screen instead of showing a message.
- Abstract #8 (Faye Raaijmakers): the record now points to the rebuilt 2-page PDF, and the original truncated PDF is kept as a backup. It still has its 5 reviewers. None of them has submitted a review yet. One reviewer (S. David) saved a draft at 09:45 Amsterdam time, before the replacement, so they likely read the truncated version.
- Replacing the file automatically cleared #8's "anonymity checked" tick. This is expected: the system clears the tick whenever a PDF changes.

## Steps
1. Open the SOC page in the browser while signed in as an admin to reproduce the endless "Loading…". Read the browser error to find the exact cause before changing anything.
2. Fix the cause. Also make the page show a clear error message with a "Try again" button instead of staying on "Loading…" forever.
3. Abstract #8: tick "anonymity checked" again for the rebuilt PDF, since it was already checked visually. Then confirm that the SOC page and the reviewer page both open the new 2-page PDF.
4. Optional, needs your approval: send one short note to S. David (and the other 4 reviewers of #8) saying the PDF was replaced with the complete version. Nothing gets sent without your OK.

## Technical details
- In src/pages/Soc.tsx, wrap the loader in try/catch/finally, handle `error` from the query, and add an error state with a retry. Check ProtectedRoute/AuthContext `loading` if the hang happens there.
- To tick #8 again, set abstracts.pdf_anon_checked_at = now() for abstract_number 8. This is a data update, not a schema change.
