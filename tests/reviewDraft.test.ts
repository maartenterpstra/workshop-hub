import { describe, expect, test } from "bun:test";
import { mergeDraft } from "../src/lib/reviewDraft";

describe("mergeDraft", () => {
  test("draft text wins over the empty form", () => {
    const r = mergeDraft({ feedback_value: "", score_novelty: null } as any, { feedback_value: "Strong idea", score_novelty: 4 });
    expect(r.feedback_value).toBe("Strong idea");
    expect(r.score_novelty).toBe(4);
  });
  test("submitted review stays when there is no draft", () => {
    const base = { id: "r1", feedback_tips: "Cite X" };
    expect(mergeDraft(base, null)).toEqual(base);
  });
  test("a draft never replaces the review id", () => {
    expect(mergeDraft({ id: "r1" } as any, { id: "evil", feedback_tips: "t" } as any).id).toBe("r1");
  });
});

import { reviewState } from "../src/lib/reviewDraft";
describe("reviewState", () => {
  test("nothing saved", () => expect(reviewState(null, null)).toBe("not_started"));
  test("draft only", () => expect(reviewState(null, "2026-12-10T10:00:00Z")).toBe("draft"));
  test("submitted, no draft", () => expect(reviewState("2026-12-10T10:00:00Z", null)).toBe("submitted"));
  test("draft newer than submit means unsaved changes", () =>
    expect(reviewState("2026-12-10T10:00:00Z", "2026-12-11T10:00:00Z")).toBe("submitted_with_draft"));
  test("draft older than submit is ignored", () =>
    expect(reviewState("2026-12-11T10:00:00Z", "2026-12-10T10:00:00Z")).toBe("submitted"));
});

import { parseScoreKey } from "../src/lib/reviewDraft";
describe("parseScoreKey", () => {
  test("1–5 sets the score", () => { expect(parseScoreKey("1", null)).toBe(1); expect(parseScoreKey("5", 2)).toBe(5); });
  test("0, 6, letters keep the current score", () => {
    expect(parseScoreKey("0", 3)).toBe(3); expect(parseScoreKey("6", 3)).toBe(3); expect(parseScoreKey("a", null)).toBe(null);
  });
});
