import { describe, expect, test } from "bun:test";
import { computeReviewProgress, pct } from "../src/lib/reviewProgress";

describe("computeReviewProgress", () => {
  test("skips withdrawn abstracts and conflict declines; finished = all own reviews done", () => {
    const p = computeReviewProgress([
      { status: "submitted", assignments: [
        { reviewer_id: "a", status: "done" },
        { reviewer_id: "b", status: "pending" },
        { reviewer_id: "c", status: "declined_coi" },
      ] },
      { status: "withdrawn", assignments: [{ reviewer_id: "a", status: "pending" }] },
      { status: "submitted", assignments: [{ reviewer_id: "b", status: "done" }] },
    ]);
    expect(p).toEqual({ reviewsDone: 2, reviewsTotal: 3, reviewersFinished: 1, reviewersTotal: 2 });
  });
  test("pct", () => {
    expect(pct(227, 507)).toBe(45);
    expect(pct(0, 0)).toBe(0);
  });
});
