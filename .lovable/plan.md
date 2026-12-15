# Weighted average in the SOC Excel export

## Weights
Reproducibility counts 0.1; Technical, Relevance, Novelty and Session fit count 0.225 each (total 1.0).

## Changes
1. **Abstracts sheet**: new "Weighted average" column right after "Total average".
2. **Reviews sheet**: new "Weighted average" column for each review, and in each abstract's bold "Average" row.
3. **Session averages sheet**: new "Weighted average" column per session.
4. **Note on the weights**: a new "Notes" sheet listing each category with its weight and how the weighted average is computed; the "Weighted average" headers also carry a cell comment with the same weights. The plain "Total average" stays unchanged.
5. If a reviewer left a category blank, the weights of the categories they did fill in are rescaled to sum to 1, so a missing score does not pull the result down.

## Technical details
- `src/lib/scoring.ts`: add `SCORE_WEIGHTS` (score_reproducibility 0.1, others 0.225) and `weightedReviewAverage(r)`; weighted total for a set of reviews = mean of each reviewer's weighted average, same rule as the plain total.
- `src/lib/scoreSummary.ts`: add `weighted` to `ScoreSummary`.
- `src/lib/excelExport.ts`: add the column on the three sheets, the header comments and the Notes sheet, with the weights text built from `SCORE_WEIGHTS` so note and numbers cannot drift.
- Tests in `tests/`: hand-computed cases (e.g. all 4 except reproducibility 1 gives 3.7) and the rescaling for a missing score.
