import { describe, expect, test } from "bun:test";
import { groupAffiliations } from "../src/lib/authorAffiliations";
import { bookContents } from "../src/lib/abstractBook";

describe("authors with numbered affiliations", () => {
  test("identical affiliations are listed once, numbered in order of first appearance", () => {
    const g = groupAffiliations([
      { name: "A. Jansen", affiliation: "UMC Utrecht, the Netherlands" },
      { name: "B. Rossi", affiliation: "UMC Utrecht, the Netherlands; Politecnico di Milano, Italy" },
      { name: "C. Müller", affiliation: "Politecnico di Milano, Italy" },
    ]);
    expect(g.affiliations).toEqual(["UMC Utrecht, the Netherlands", "Politecnico di Milano, Italy"]);
    expect(g.authors).toEqual([{ name: "A. Jansen", refs: [1] }, { name: "B. Rossi", refs: [1, 2] }, { name: "C. Müller", refs: [2] }]);
  });
  test("capitals, extra spaces and trailing punctuation do not create a second affiliation", () => {
    const g = groupAffiliations([{ name: "A", affiliation: "UMC  Utrecht." }, { name: "B", affiliation: "umc utrecht" }, { name: "C", affiliation: " UMC Utrecht ; UMC Utrecht" }]);
    expect(g.affiliations).toEqual(["UMC Utrecht"]);
    expect(g.authors.map((a) => a.refs)).toEqual([[1], [1], [1]]);
  });
  test("an author without affiliation gets no number", () => {
    const g = groupAffiliations([{ name: "A", affiliation: null }, { name: "B" }, { name: "C", affiliation: "X" }]);
    expect(g.authors.map((a) => a.refs)).toEqual([[], [], [1]]);
    expect(g.affiliations).toEqual(["X"]);
  });
});

describe("abstract book contents", () => {
  const it = (slug: string, kind: string, session_name: string | null) => ({ slug, kind, session_name });
  test("grouped by session, oral before online, invited talks last, the book itself left out", () => {
    const c = bookContents([it("10", "online", "S2 B"), it("2", "oral", "S2 B"), it("7", "oral", "S1 A"), it("k1", "invited", null), it("book", "book", null), it("3", "online", "S1 A")]);
    expect(c.map((g) => g.session)).toEqual(["S1 A", "S2 B", "Invited talks"]);
    expect(c[0].items.map((x) => `${x.tag} ${x.item.slug}`)).toEqual(["Oral 7", "Online poster 3"]);
    expect(c[1].items.map((x) => `${x.tag} ${x.item.slug}`)).toEqual(["Oral 2", "Online poster 10"]);
    expect(c[2].items.map((x) => x.tag)).toEqual(["Invited"]);
  });
});
