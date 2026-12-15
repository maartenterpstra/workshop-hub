# Per-category averages in the SOC Excel export

## What I found
The "Export to Excel" button on the SOC page already has columns "Avg Technical", "Avg Relevance", "Avg Novelty", "Avg Reproducibility", "Avg Session fit" and "Total average" on the Abstracts sheet. They are stored only as spreadsheet formulas with no saved value, so they appear empty in previews (email attachments, Finder/Quick Look, Teams, SharePoint previews, some Google Sheets imports) and only fill in after Excel recalculates. That is most likely why the averages look missing.

The five categories match what reviewers fill in (451 reviews have all five; the unused "Methods" category has no scores and stays out).

## Changes
1. **Abstracts sheet**: write the real average values for each of the five categories and the total, computed in the app with the same rules as the SOC screen (total = mean of each reviewer's average). They show in every viewer, are sortable and filterable, formatted to two decimals.
2. **Reviews sheet**: add a bold "Average" row under each abstract's reviews, with the per-category average and overall average, so each abstract's block ends with its summary.
3. **New "Session averages" sheet**: one row per session (S1–S6) with the per-category averages and the total over all reviewed abstracts in that session, plus the number of abstracts and reviews.
4. Demo, withdrawn abstracts and reviews from conflict-declined assignments stay excluded, as on the SOC screen.

## Technical details
- `src/lib/excelExport.ts`: reuse `SCORE_CRITERIA`, `criterionAverages`, `totalAverage` from `src/lib/scoring.ts` instead of the local `crit` copy; set plain numeric cell values (no formulas) on the Abstracts sheet; insert per-abstract average rows on Reviews; add the Session averages worksheet.
- Exclude reviews whose assignment status is `declined_coi` and abstracts with status `withdrawn` (select `status` on assignments).
- Add a small test in `tests/` for a pure helper that builds the per-abstract and per-session average rows (expected values from hand-computed scores).
- Verify by generating the workbook and reading it back to confirm values are present without recalculation.
