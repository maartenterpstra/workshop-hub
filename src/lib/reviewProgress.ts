export interface ProgressAbstract {
  status?: string | null;
  assignments: { reviewer_id: string; status: string }[];
}

export interface ReviewProgress {
  reviewsDone: number;
  reviewsTotal: number;
  reviewersFinished: number;
  reviewersTotal: number;
}

/** Counts submitted reviews and finished reviewers, skipping withdrawn abstracts and conflict declines. */
export function computeReviewProgress(abstracts: ProgressAbstract[]): ReviewProgress {
  let reviewsDone = 0;
  let reviewsTotal = 0;
  const perReviewer = new Map<string, { done: number; total: number }>();
  for (const a of abstracts) {
    if (a.status === "withdrawn") continue;
    for (const asn of a.assignments) {
      if (asn.status === "declined_coi") continue;
      const done = asn.status === "done";
      reviewsTotal++;
      if (done) reviewsDone++;
      const r = perReviewer.get(asn.reviewer_id) ?? { done: 0, total: 0 };
      r.total++;
      if (done) r.done++;
      perReviewer.set(asn.reviewer_id, r);
    }
  }
  let reviewersFinished = 0;
  for (const r of perReviewer.values()) if (r.done >= r.total) reviewersFinished++;
  return { reviewsDone, reviewsTotal, reviewersFinished, reviewersTotal: perReviewer.size };
}

export const pct = (n: number, d: number) => (d === 0 ? 0 : Math.round((n / d) * 100));
