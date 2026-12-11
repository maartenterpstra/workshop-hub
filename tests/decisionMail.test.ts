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

import { groupByRecipient, mergeSections } from "../supabase/functions/_shared/decisionMail";
describe("one merged email per first author", () => {
  test("same first author (any case) gets one email, others separate", () => {
    const g = groupByRecipient([{ to: "a@x.org", id: 1 }, { to: "b@x.org", id: 2 }, { to: "A@x.org", id: 3 }]);
    expect(g.map((x) => [x.to, x.items.map((i) => i.id)])).toEqual([["a@x.org", [1, 3]], ["b@x.org", [2]]]);
  });
  test("merged email contains every abstract section", () => {
    const m = mergeSections([
      { abstractId: "1", kind: "reject", subject: "s1", body: "Body one" },
      { abstractId: "2", kind: "oral", subject: "s2", body: "Body two" },
    ]);
    expect(m.subject).toContain("2 abstracts");
    expect(m.body).toContain("Body one");
    expect(m.body).toContain("Body two");
  });
  test("single abstract keeps its own subject", () => {
    expect(mergeSections([{ abstractId: "1", kind: "online", subject: "s1", body: "B" }]).subject).toBe("s1");
  });
});
