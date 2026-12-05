# Speed up page loading (especially admin)

## What I found
- The database itself is healthy (memory 58%, few connections, 17 MB of data), so a bigger server would not help.
- The slowest request by far is the "abstracts that list my email" lookup on My Abstracts: about 156 ms each time, up to 660 ms, called 1,230 times. The table is tiny, so the time goes into the 12 access rules checked for every row, not into the amount of data.
- The SOC/admin overview loads every abstract with all authors, reviewers and full review texts in one go (about 70 ms, up to 200 ms on the server, plus a large download) every time the page opens.
- Every page of the site, including the admin, SOC, review and PDF-viewer pages and their heavy add-ons (PDF drawing, Excel export), is downloaded on the first visit, even by public visitors.

## Plan
1. Measure first: record real loading times per page from visitors, and the size of the first download, so we can compare before and after.
2. Load each page only when it is opened (public Home stays instant), and load PDF drawing and Excel export only when someone actually opens a PDF or exports.
3. Replace the co-author email lookup with one fast server check that uses the confirmed email directly, and simplify the overlapping access rules on the authors table so each row is checked once.
4. Split the SOC/admin overview: first load a light list (number, title, session, status, review count, average score), and fetch full abstract text, authors and review comments only when an abstract is opened or exported.
5. Remember already-loaded data while switching between admin tabs, so going back does not reload everything.
6. Show the page layout immediately with placeholders instead of one full-page "Loading…".
7. Re-measure the same requests and pages and report the difference.

## Technical details
- Routes: React.lazy + one Suspense around Routes, Home eager; dynamic import() for pdfjs-dist and xlsx.
- Co-author: security-definer RPC returning abstract ids where lower(email)=lower(auth email) and mailbox verified; consolidate permissive SELECT policies on abstract_authors; add index on lower(email).
- SOC: summary RPC or narrowed select; detail fetch on demand; keep toList normalisation; blinding and admin-only rules unchanged.
- Caching via React Query (already present) with staleTime for admin datasets.
- Verify with supabase slow_queries / EXPLAIN ANALYZE and web_vitals p75 before and after.
