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
