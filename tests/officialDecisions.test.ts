import { describe, expect, it } from "bun:test";
import { officialDecisionsMap } from "../src/lib/officialDecisions";

describe("officialDecisionsMap", () => {
  it("hides draft and confirmed-but-unsent decisions from authors", () => {
    const map = officialDecisionsMap([
      { abstract_id: "draft", decision: "oral", note: "draft note", emailed_at: null },
      { abstract_id: "missing", decision: "reject", note: null },
      { abstract_id: "sent", decision: "online", note: "well done", emailed_at: "2026-12-17T10:00:00Z" },
    ]);
    expect(map["draft"]).toBeUndefined();
    expect(map["missing"]).toBeUndefined();
    expect(map["sent"]).toEqual({ decision: "online", note: "well done" });
  });
});