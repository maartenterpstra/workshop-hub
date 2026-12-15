import { criterionAverages, totalAverage, weightedTotalAverage } from "@/lib/scoring";

type Review = Record<string, unknown>;

export type ScoreSummary = { reviews: number; criteria: (number | null)[]; total: number | null; weighted: number | null };

/** Per-category averages and total for one set of reviews. */
export const summarizeReviews = (reviews: Review[]): ScoreSummary => ({
  reviews: reviews.length,
  criteria: criterionAverages(reviews),
  total: totalAverage(reviews),
  weighted: weightedTotalAverage(reviews),
});

export type SessionSummary = ScoreSummary & { session: string; abstracts: number };

/** One row per session, pooling every review of that session's abstracts; sorted by session name. */
export const summarizeSessions = (items: { session: string; reviews: Review[] }[]): SessionSummary[] => {
  const by = new Map<string, { abstracts: number; reviews: Review[] }>();
  for (const it of items) {
    const g = by.get(it.session) ?? { abstracts: 0, reviews: [] };
    g.abstracts++;
    g.reviews.push(...it.reviews);
    by.set(it.session, g);
  }
  return [...by.entries()]
    .sort(([a], [b]) => (a || "\uffff").localeCompare(b || "\uffff"))
    .map(([session, g]) => ({ session, abstracts: g.abstracts, ...summarizeReviews(g.reviews) }));
};
