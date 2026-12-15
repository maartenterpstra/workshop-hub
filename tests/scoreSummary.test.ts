import { describe, expect, test } from "bun:test";
import { summarizeReviews, summarizeSessions } from "../src/lib/scoreSummary";

const r = (t: number, rel: number, n: number, rep: number, f: number) => ({
  score_technical: t, score_relevance: rel, score_novelty: n, score_reproducibility: rep, score_fit_session: f,
});

describe("Excel per-category averages", () => {
  test("abstract summary averages each category across its reviews", () => {
    const s = summarizeReviews([r(5, 4, 3, 2, 1), r(3, 4, 5, 4, 3)]);
    expect(s.reviews).toBe(2);
    expect(s.criteria).toEqual([4, 4, 4, 3, 2]);
    expect(s.total).toBe(3.4);
    expect(s.weighted).toBeCloseTo(4.5 / 1.3, 12);
  });
  test("session summary pools reviews of all abstracts in the session", () => {
    const rows = summarizeSessions([
      { session: "S2", reviews: [r(5, 5, 5, 5, 5)] },
      { session: "S1", reviews: [r(2, 2, 2, 2, 2)] },
      { session: "S1", reviews: [r(4, 4, 4, 4, 4), r(3, 3, 3, 3, 3)] },
    ]);
    expect(rows.map((x) => x.session)).toEqual(["S1", "S2"]);
    expect(rows[0].abstracts).toBe(2);
    expect(rows[0].reviews).toBe(3);
    expect(rows[0].criteria).toEqual([3, 3, 3, 3, 3]);
    expect(rows[1].total).toBe(5);
    expect(rows[0].weighted).toBeCloseTo(3, 12);
    expect(rows[1].weighted).toBeCloseTo(5, 12);
  });
  test("no reviews gives empty averages", () => {
    expect(summarizeReviews([]).total).toBeNull();
  });
});
