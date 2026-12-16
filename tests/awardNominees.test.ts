import { describe, expect, test } from "bun:test";
import { awardNominees as browser, type AwardCandidate } from "../src/lib/awardNominees";
import { awardNominees as server, nominationScore } from "../supabase/functions/_shared/awardNominees";
import { totalAverage } from "../src/lib/scoring";

const candidate = (id: string, session: string | null, score: number | null, decision = "oral", status = "submitted"): AwardCandidate => ({ id, session, score, decision, status });
for (const [name, select] of [["browser", browser], ["email", server]] as const) {
  describe(`${name} outstanding-presentation nominees`, () => {
    test("selects the highest score independently in each session", () => {
      expect([...select([candidate("a", "S1", 4.2), candidate("b", "S1", 4.1), candidate("c", "S2", 3.9)]).keys()]).toEqual(["a", "c"]);
    });
    test("does not tie scores merely because their display rounds equally", () => {
      expect([...select([candidate("a", "S1", 4.201), candidate("b", "S1", 4.204)]).keys()]).toEqual(["b"]);
    });
    test("all exact top ties qualify", () => {
      const result = select([candidate("a", "S1", 4.2), candidate("b", "S1", 4.2), candidate("c", "S1", 4)]);
      expect([...result.keys()]).toEqual(["a", "b"]);
      expect(result.get("a")).toEqual({ session: "S1", tied: true });
    });
    test("posters, rejections, withdrawn, unscored and unassigned work cannot qualify", () => {
      const excluded = [candidate("physical", "S1", 5, "poster"), candidate("online", "S1", 5, "online"), candidate("rejected", "S1", 5, "reject"), candidate("withdrawn", "S1", 5, "oral", "withdrawn"), candidate("null", "S1", null), candidate("nan", "S1", NaN), candidate("infinite", "S1", Infinity), candidate("session", null, 5)];
      expect(select(excluded).size).toBe(0);
      expect([...select([...excluded, candidate("a", "S1", 4)]).keys()]).toEqual(["a"]);
    });
    test("recalculates when a leading talk changes decision or session", () => {
      const items = [candidate("a", "S1", 4.5), candidate("b", "S1", 4), candidate("c", "S2", 4.2)];
      expect([...select(items).keys()]).toEqual(["a", "c"]);
      expect([...select(items.map((c) => c.id === "a" ? { ...c, decision: "online" } : c)).keys()]).toEqual(["b", "c"]);
      expect([...select(items.map((c) => c.id === "a" ? { ...c, session: "S2" } : c)).keys()].sort()).toEqual(["a", "b"]);
    });
  });
}
test("email ranking uses the exact SOC available-category / equal-reviewer average, never legacy Methods", () => {
  const reviews = [{ score_technical: 5, score_novelty: 3, score_methods: 1 }, { score_relevance: 3, score_technical: 3, score_reproducibility: 3, score_novelty: 3, score_fit_session: 3 }, {}];
  expect(nominationScore(reviews)).toBe(3.5);
  expect(nominationScore(reviews)).toBe(totalAverage(reviews));
  expect(nominationScore([{}])).toBeNull();
});
