# Use equal-weight averages only

## Requested change
Remove the separate weighted average from the SOC Excel export. Technical, Relevance, Novelty, Reproducibility and Session fit will all count equally.

## Implementation
1. Keep the existing ordinary review and total averages, which already give equal weight to available categories within each review and equal weight to each reviewer. Missing scores remain excluded rather than becoming zero.
2. Remove the “Weighted average” column from Abstracts, Reviews and Session averages. Keep per-category averages, review counts, provisional decisions, notes to authors and DOI columns.
3. Replace the unequal-weight table and explanation in Notes with a short equal-weight explanation: each of the five categories contributes 20% for a complete review. Preserve the decision/publication explanation.
4. Remove the unused weighted-score helpers and summary fields. Update the project scoring rule to reflect equal weights.

## Technical details
Changes concern `src/lib/scoring.ts`, `src/lib/scoreSummary.ts`, `src/lib/excelExport.ts`, their tests and the export-column test in `tests/programmeDoc.test.ts`. Adjust column positions, widths and number formats after removing the extra column. No stored reviews, decisions, schedule positions or email calculations will be changed by this request.

## Verification
- Test a review with four scores of 4 and Reproducibility of 1: ordinary average must be 3.4.
- Test incomplete reviews and equal reviewer contributions.
- Generate and read back an Excel workbook: verify no Weighted average columns, correct stored per-category and total values, aligned decision/DOI columns and equal-weight Notes.
- Run `bun test tests/` and check the latest application build result.
