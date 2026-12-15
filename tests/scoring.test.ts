import { describe, expect, test } from "bun:test";
import { criterionAverages, reviewAverage, totalAverage, formatScore, weightedReviewAverage, weightedTotalAverage } from "../src/lib/scoring";

const full = (v: number) => ({ score_technical: v, score_relevance: v, score_novelty: v, score_reproducibility: v, score_fit_session: v });

describe("SOC scoring", () => {
  test("weighted export uses four 0.3 weights and reproducibility 0.1 divided by 1.3", () => {
    const review = { ...full(4), score_reproducibility: 1 };
    expect(weightedReviewAverage(review)).toBeCloseTo(4.9 / 1.3, 12);
    expect(reviewAverage(review)).toBe(3.4);
  });
  test("weighted export rescales remaining weights for missing scores", () => {
    expect(weightedReviewAverage({ score_technical: 5, score_reproducibility: 1 })).toBeCloseTo(1.6 / 0.4, 12);
    expect(weightedReviewAverage({ score_technical: null, score_relevance: NaN })).toBeNull();
  });
  test("weighted totals give equal weight to each reviewer", () => {
    expect(weightedTotalAverage([full(5), { score_reproducibility: 1 }])).toBeCloseTo(3, 12);
    expect(weightedTotalAverage([])).toBeNull();
  });
  test("every reviewer counts equally even if one misses a score", () => {
    const a = full(5);
    const b = { score_technical: 1, score_relevance: null, score_novelty: null, score_reproducibility: null, score_fit_session: null };
    expect(reviewAverage(b)).toBe(1);
    expect(totalAverage([a, b])).toBe(3);
  });
  test("per-criterion averages", () => {
    expect(criterionAverages([full(4), full(2)])).toEqual([3, 3, 3, 3, 3]);
  });
  test("no reviews shows a dash", () => {
    expect(totalAverage([])).toBeNull();
    expect(formatScore(null)).toBe("—");
    expect(formatScore(3.456)).toBe("3.46");
  });
});
