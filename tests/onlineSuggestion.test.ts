import { describe, expect, test } from "bun:test";
import { suggestedNonTalkDecision, suggestionFor } from "../src/lib/onlineSuggestion";

describe("two poster thresholds", () => {
  test("the higher cutoff selects a physical poster, inclusively", () => {
    expect(suggestedNonTalkDecision(3.5, 3.5, 3)).toBe("poster");
    expect(suggestedNonTalkDecision(3.49, 3.5, 3)).toBe("online");
  });
  test("3.0 selects an online poster and lower scores are rejected", () => {
    expect(suggestedNonTalkDecision(3, 3.5, 3)).toBe("online");
    expect(suggestedNonTalkDecision(2.99, 3.5, 3)).toBe("reject");
  });
  test("talks are never reclassified by a threshold suggestion", () => {
    expect(suggestionFor(4.2, "oral", 3.5, 3)).toBeNull();
  });
  test("suggestions appear only when the draft outcome differs", () => {
    expect(suggestionFor(3.6, "online", 3.5, 3)).toBe("poster");
    expect(suggestionFor(3.2, "online", 3.5, 3)).toBeNull();
  });
});
