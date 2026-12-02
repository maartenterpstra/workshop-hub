import { describe, expect, test } from "bun:test";
import { averageScores, firstAuthorEmail } from "../supabase/functions/_shared/decisionMail";

describe("decision email goes to the first author only", () => {
  test("picks the lowest author_order with an email", () => {
    expect(firstAuthorEmail([{ email: "b@x.org", author_order: 2 }, { email: "A@x.org", author_order: 1 }], "s@x.org")).toBe("a@x.org");
  });
  test("skips a first author without email", () => {
    expect(firstAuthorEmail([{ email: null, author_order: 1 }, { email: "b@x.org", author_order: 2 }], "s@x.org")).toBe("b@x.org");
  });
  test("falls back to the submitter", () => {
    expect(firstAuthorEmail([], "s@x.org")).toBe("s@x.org");
  });
});

describe("scores are averaged over reviewers", () => {
  test("per criterion and overall", () => {
    const r = averageScores([{ score_novelty: 4, score_methods: 3 }, { score_novelty: 5, score_methods: 2 }]);
    expect(r.per).toEqual([{ label: "Novelty", avg: 4.5 }, { label: "Methods", avg: 2.5 }]);
    expect(r.overall).toBe(3.5);
    expect(r.reviewers).toBe(2);
  });
});
