# Fix "reviews.map is not a function" on the SOC dashboard

## Cause
Each reviewer assignment can have at most one review. The system now returns that review as a single item instead of a list. The SOC dashboard still expects a list, so it fails as soon as any review has been submitted. That is why it started failing as reviews came in.

## Same problem elsewhere
- SOC dashboard: broken (the error you see).
- Admin review export (CSV): broken in the same way. It would produce wrong rows or fail.
- Excel export of abstracts with scores: works by luck today, but it relies on the same assumption.
- Decision emails with reviewer feedback: also works by luck today.
- Reviewer page: unaffected, because it loads reviews a different way.

## Steps
1. Add one small helper that always turns "no review / one review / a list of reviews" into a list.
2. Use it in the SOC dashboard, the admin CSV export, the Excel export and the decision-email function, so all of them read reviews the same way.
3. Add a small test for the helper (no review, one review, list).
4. Check the SOC dashboard loads in the preview with real reviews.

## Technical details
- New `toList<T>(v: T | T[] | null | undefined): T[]` in src/lib (and an inline copy in supabase/functions/send-author-email, then redeploy that function).
- Replace `asn.reviews ?? []` / `x.reviews ?? []` in src/pages/Soc.tsx, src/components/AdminExports.tsx and src/lib/excelExport.ts.
- Test in tests/ and run it with `bun test tests/`.
