import { describe, expect, test } from "bun:test";
import { groupBySession } from "../src/lib/groupBySession";

const it = (id: string, s: string | null, avgScore: number | null) => ({ id, title: id, avgScore, s });

describe("groupBySession", () => {
  test("groups in session order and ranks by score, unscored last", () => {
    const g = groupBySession([it("a", "S2", 3), it("b", "S1", 2), it("c", "S1", null), it("d", "S1", 4.5), it("e", null, 1)], (x) => x.s, ["S1", "S2"]);
    expect(g.map((x) => x.sessionId)).toEqual(["S1", "S2", null]);
    expect(g[0].items.map((x) => x.id)).toEqual(["d", "b", "c"]);
  });
});
