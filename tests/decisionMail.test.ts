import { describe, expect, test } from "bun:test";
import { ABSTRACT_CONSENT_REQUEST, PHIRO_VSI_URL, acceptanceInstructions, averageScores, decisionEmail, firstAuthorEmail, firstAuthorName } from "../supabase/functions/_shared/decisionMail";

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

describe("acceptance instructions", () => {
  test("talks and physical posters without presenters become online posters", () => {
    expect(acceptanceInstructions("oral")).toContain("become an online poster");
    expect(acceptanceInstructions("poster")).toContain("become an online poster");
  });
  test("online posters explain the discussion PCs", () => {
    expect(acceptanceInstructions("online")).toContain("PCs");
  });
  test("publication permission is abstract-only and the phiRO link is present", () => {
    expect(ABSTRACT_CONSENT_REQUEST).toContain("abstract only");
    expect(ABSTRACT_CONSENT_REQUEST).toContain("CC BY 4.0");
    expect(PHIRO_VSI_URL).toContain("sciencedirect.com/special-issue/");
  });
  test("the first author's name is used without changing recipient selection", () => {
    const authors = [{ name: "Ada Lovelace", email: "ada@example.org", author_order: 1 }];
    expect(firstAuthorName(authors)).toBe("Ada Lovelace");
    expect(firstAuthorEmail(authors, "other@example.org")).toBe("ada@example.org");
  });
});

describe("complete decision email text", () => {
  const scores = averageScores([{ score_novelty: 4, score_technical: 5, score_relevance: 4, score_reproducibility: 3, score_fit_session: 4 }]);
  test.each(["oral", "poster", "online"])("%s acceptance has the response, consent and phiRO material", (kind) => {
    const mail = decisionEmail(kind, "Example", { session_id: "S1", start_time: "11:00", end_time: "11:12" }, null, [], scores);
    expect(mail.body).toContain("15 January 2027");
    expect(mail.body).toContain("https://aiinrt.org/my-abstracts");
    expect(mail.body).toContain("CC BY 4.0");
    expect(mail.body).toContain("abstract only");
    expect(mail.body).toContain(PHIRO_VSI_URL);
    expect(mail.body).toContain("Overall average: 4.0");
  });
  test("physical and online poster wording is distinct", () => {
    expect(decisionEmail("poster", "Physical", null, null).body).toContain("PHYSICAL POSTER");
    expect(decisionEmail("online", "Online", null, null).body).toContain("PCs");
  });
  test("rejection has feedback but no acceptance material", () => {
    const body = decisionEmail("reject", "Rejected", null, null, [{ comments_for_authors: "Legacy feedback" }], scores).body;
    expect(body).toContain("Legacy feedback");
    expect(body).not.toContain(PHIRO_VSI_URL);
    expect(body).not.toContain("15 January 2027");
    expect(body).not.toContain("CC BY 4.0");
  });
  test("modern structured feedback is not duplicated by its legacy combined copy", () => {
    const body = decisionEmail("poster", "Feedback", null, null, [{ feedback_value: "Useful", feedback_improve: "Clarify", feedback_tips: "Share", comments_for_authors: "Useful Clarify Share" }]).body;
    expect(body).toContain("Where is the value? Useful");
    expect(body).toContain("What could be done better? Clarify");
    expect(body).toContain("Tips: Share");
    expect(body).not.toContain("Comments: Useful Clarify Share");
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
    expect(m.body).toContain("Dear first author,");
  });
  test("single abstract keeps its own subject and uses the first author's name", () => {
    const mail = mergeSections([{ abstractId: "1", kind: "online", subject: "s1", body: "B", firstName: "Ada Lovelace" }]);
    expect(mail.subject).toBe("s1");
    expect(mail.body).toContain("Dear Ada Lovelace,");
  });
});

describe("Outstanding Presentation Award notification", () => {
  const nomination = { session: "S1 Segmentation & Registration", tied: false };
  test("only a nominated talk gets the audience-vote eligibility text", () => {
    const body = decisionEmail("oral", "Nominee", null, null, [], undefined, nomination).body;
    expect(body).toContain("highest-scoring accepted talk in S1 Segmentation & Registration");
    expect(body).toContain("The audience will vote during the two workshop days (1–2 April 2027)");
    expect(body).toContain("not the final award result");
    expect(body).toContain(PHIRO_VSI_URL);
    expect(body).toContain("15 January 2027");
    expect(decisionEmail("oral", "Other talk", null, null).body).not.toContain("Outstanding Presentation Award");
  });
  test.each(["poster", "online", "reject"])("%s never gets nomination wording, even if passed mistakenly", (kind) => {
    expect(decisionEmail(kind, "Other format", null, null, [], undefined, nomination).body).not.toContain("Outstanding Presentation Award");
  });
  test("exact ties explain joint eligibility", () => {
    const body = decisionEmail("oral", "Joint", null, null, [], undefined, { ...nomination, tied: true }).body;
    expect(body).toContain("joint highest-scoring accepted talk");
    expect(body).toContain("All talks tied for the highest score in this session are eligible");
  });
  test("a merged email puts nomination only in its relevant abstract section", () => {
    const nominated = decisionEmail("oral", "Nominated title", null, null, [{ feedback_value: "Useful", comments_for_authors: "Useful" }], undefined, nomination);
    const other = decisionEmail("poster", "Poster title", null, null);
    const merged = mergeSections([{ abstractId: "n", kind: "oral", ...nominated }, { abstractId: "p", kind: "poster", ...other }]);
    const parts = merged.body.split("=== Abstract 2 of 2 ===");
    expect(parts[0]).toContain("Outstanding Presentation Award");
    expect(parts[1]).not.toContain("Outstanding Presentation Award");
    expect(nominated.body.match(/Where is the value\? Useful/g)?.length).toBe(1);
    expect(nominated.body.match(/Attendance:/g)?.length).toBe(1);
    expect(nominated.subject).toBe(decisionEmail("oral", "Nominated title", null, null).subject);
  });
});

import { decisionRecipients, pendingRecipients } from "../supabase/functions/_shared/decisionMail";
describe("decision also reaches the submitter and the presenting author", () => {
  const authors = [
    { email: "First@x.org", author_order: 1, is_presenting: false },
    { email: "presenter@x.org", author_order: 2, is_presenting: true },
    { email: "other@x.org", author_order: 3, is_presenting: false },
  ];
  test("first author, submitter and presenter each once; other co-authors not", () => {
    expect(decisionRecipients(authors, "Submitter@x.org")).toEqual(["first@x.org", "submitter@x.org", "presenter@x.org"]);
  });
  test("one person in several roles gets one email", () => {
    expect(decisionRecipients([{ email: "a@x.org", author_order: 1, is_presenting: true }], "A@x.org")).toEqual(["a@x.org"]);
  });
  test("nobody receives the same decision twice", () => {
    expect(pendingRecipients(["first@x.org", "submitter@x.org"], ["FIRST@x.org "])).toEqual(["submitter@x.org"]);
    expect(pendingRecipients(["first@x.org"], ["first@x.org"])).toEqual([]);
  });
  test("a copy says why it was sent", () => {
    const mail = mergeSections([{ abstractId: "1", kind: "poster", subject: "s", body: "B", firstName: "Rita", copy: true }]);
    expect(mail.body).toContain("Dear Rita,");
    expect(mail.body).toContain("submitter or presenting author");
  });
});
