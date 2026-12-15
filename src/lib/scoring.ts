export const SCORE_CRITERIA = [
  ["score_technical", "Technical"],
  ["score_relevance", "Relevance"],
  ["score_novelty", "Novelty"],
  ["score_reproducibility", "Reproducibility"],
  ["score_fit_session", "Session fit"],
] as const;

export const SCORE_WEIGHTS = {
  score_technical: 0.3,
  score_relevance: 0.3,
  score_novelty: 0.3,
  score_reproducibility: 0.1,
  score_fit_session: 0.3,
} as const;

type Review = Record<string, unknown>;
const mean = (xs: number[]) => (xs.length ? xs.reduce((s, n) => s + n, 0) / xs.length : null);
const nums = (xs: unknown[]) => xs.filter((n): n is number => typeof n === "number" && Number.isFinite(n));

/** Average of one reviewer's own scores. */
export const reviewAverage = (r: Review) => mean(nums(SCORE_CRITERIA.map(([k]) => r[k])));

/** Average per criterion across reviews. */
export const criterionAverages = (reviews: Review[]) =>
  SCORE_CRITERIA.map(([k]) => mean(nums(reviews.map((r) => r[k]))));

/** Total = mean of each reviewer's average, so every reviewer counts equally. */
export const totalAverage = (reviews: Review[]) =>
  mean(nums(reviews.map(reviewAverage)));

/** Export-only weighted score; missing scores are excluded from both numerator and denominator. */
export const weightedReviewAverage = (r: Review) => {
  let weightedSum = 0;
  let weightSum = 0;
  for (const [key] of SCORE_CRITERIA) {
    const score = r[key];
    if (typeof score !== "number" || !Number.isFinite(score)) continue;
    weightedSum += score * SCORE_WEIGHTS[key];
    weightSum += SCORE_WEIGHTS[key];
  }
  return weightSum ? weightedSum / weightSum : null;
};

/** Each reviewer contributes equally to abstract/session weighted totals. */
export const weightedTotalAverage = (reviews: Review[]) =>
  mean(nums(reviews.map(weightedReviewAverage)));

export const formatScore = (v: number | null | undefined) => (v == null ? "—" : v.toFixed(2));
