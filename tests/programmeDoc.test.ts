import { describe, expect, test } from "bun:test";
import ExcelJS from "exceljs";
import { buildProgrammeModel, programmeDocBuffer } from "../src/lib/programmeDoc";
import { buildAbstractsWorkbook } from "../src/lib/excelExport";
import { doiText } from "../src/lib/provisional";

const S6 = "Implementation, QA & Ethics";
const author = (name: string, order: number, extra: any = {}) => ({ name, affiliation: `${name} Institute`, is_presenting: order === 0, author_order: order, ...extra });
const abs = (id: string, score: number, topic = S6, authors: any[] = [author(`First ${id}`, 0), author(`Second ${id}`, 1)]) =>
  ({ id, abstract_number: Number(id.replace(/\D/g, "")) || 1, title: `Title ${id}`, status: "submitted", topic, avgScore: score, authors });
const dec = (id: string, decision: string) => ({ abstract_id: id, decision });

describe("provisional programme", () => {
  const abstracts = [
    ...[1, 2, 3, 4, 5, 6].map((n) => abs(`a${n}`, n)),
    abs("on7", 3.6), abs("po12", 3.7), abs("rej8", 1), abs("und9", 4),
    { ...abs("wd10", 5), status: "withdrawn" },
    abs("sub11", 4.9, "Segmentation & Registration", [author("Main Author", 0), author("Co Author", 1),
      { name: "Stand In", affiliation: "Other Hospital", is_presenting: true, author_order: 99, is_substitute: true, on_behalf_of_name: "Main Author" }]),
  ];
  const decisions = [...[1, 2, 3, 4, 5, 6].map((n) => dec(`a${n}`, "oral")), dec("on7", "online"), dec("po12", "poster"), dec("rej8", "reject"), dec("wd10", "oral"), dec("sub11", "oral")];
  const publications = [{ abstract_id: "a6", environment: "production", doi: "10.5281/zenodo.123" }, { abstract_id: "on7", environment: "sandbox", doi: "10.5072/zenodo.9" }];
  const m = buildProgrammeModel({ abstracts, decisions, publications });
  const session = (id: string) => m.days.flatMap((d) => d.rows).find((r) => r.kind === "session" && r.id === id) as any;
  const row = (label: string) => m.days.flatMap((d) => d.rows).find((r: any) => r.label === label)!;

  test("six talks in S6 extend the session and cut Awards & closing; lowest score first", () => {
    const s6 = session("S6");
    expect(s6.time).toBe("14:00–15:42");
    expect(s6.talks.map((t: any) => t.title)).toEqual(["Title a1", "Title a2", "Title a3", "Title a4", "Title a5", "Title a6"]);
    expect(s6.talks[5].time).toBe("15:30–15:42");
    expect(row("Awards & closing").time).toBe("16:42–17:00");
    expect(row("Farewell borrel").time).toBe("17:00–18:30");
  });

  test("rejected, undecided and withdrawn abstracts are left out", () => {
    const text = JSON.stringify(m);
    for (const hidden of ["Title rej8", "Title und9", "Title wd10"]) expect(text).not.toContain(hidden);
    expect(m.talkCount).toBe(7);
    expect(m.onlineCount).toBe(1);
  });

  test("physical posters are listed separately from talks and online posters", () => {
    expect(m.posterCount).toBe(1);
    expect(m.posters).toEqual([{ session: `S6 ${S6}`, items: [expect.objectContaining({ title: "Title po12", time: null })] }]);
    expect(JSON.stringify(m.days)).not.toContain("Title po12");
  });

  test("online posters are listed per session with their DOI", () => {
    expect(m.online).toEqual([{ session: `S6 ${S6}`, items: [expect.objectContaining({ title: "Title on7", doi: "10.5072/zenodo.9 (test DOI)", time: null })] }]);
  });

  test("only the presenter is shown: a substitute presents on behalf of the author, co-authors are left out", () => {
    const t = session("S1").talks[0];
    expect(t.presenter).toBe("Stand In on behalf of Main Author");
    expect(t.affiliation).toBe("Other Hospital");
    expect(JSON.stringify(m)).not.toContain("Co Author");
  });

  test("posters carry the complete ordered authors and affiliations, excluding presenter-only substitutes", () => {
    const poster = { ...abs("ps13", 3.8), title: "Poster with authors", authors: [author("First Poster", 0), author("Second Poster", 1), { name: "Stand In", affiliation: "Other Hospital", is_presenting: true, author_order: 99, is_substitute: true, on_behalf_of_name: "First Poster" }] };
    const model = buildProgrammeModel({ abstracts: [poster], decisions: [dec("ps13", "poster")] });
    const item = model.posters[0].items[0];
    expect(item.authors.map((a) => a.name)).toEqual(["First Poster", "Second Poster"]);
    expect(item.authors.map((a) => a.affiliation)).toEqual(["First Poster Institute", "Second Poster Institute"]);
    expect(item.presenter).toBe("Stand In on behalf of First Poster");
    expect(item.authors.some((a) => a.is_substitute)).toBe(false);
  });

  test("DOI text: reserved, test, or to be assigned", () => {
    expect(session("S6").talks[5].doi).toBe("10.5281/zenodo.123");
    expect(session("S6").talks[4].doi).toBe("to be assigned");
    expect(doiText([{ abstract_id: "x", environment: "sandbox", doi: "10.5072/a" }, { abstract_id: "x", environment: "production", doi: "10.5281/b" }], "x")).toBe("10.5281/b");
  });

  test("saved slots keep their session and order", () => {
    const moved = buildProgrammeModel({ abstracts, decisions, slots: [{ abstract_id: "a1", session_id: "S5", position: 0 }] });
    const find = (id: string) => (moved.days.flatMap((d) => d.rows).find((r) => r.kind === "session" && r.id === id) as any).talks.map((t: any) => t.title);
    expect(find("S5")).toEqual(["Title a1"]);
    expect(find("S6").length).toBe(5);
  });

  test("the Word file is a real document", async () => {
    const buf = await programmeDocBuffer(m, "2026-12-15");
    expect(buf.length).toBeGreaterThan(3000);
    expect(Buffer.from(buf).subarray(0, 2).toString()).toBe("PK");
  });
});

describe("Excel export: provisional decisions", () => {
  test("decision, status, note and DOI follow the total average; sessions get counts", () => {
    const row = (id: string, title: string) => ({ id, abstract_number: 1, title, status: "submitted", topic: { name: S6 }, authors: [], assignments: [] });
    const wb: ExcelJS.Workbook = buildAbstractsWorkbook(
      [row("a", "A"), row("b", "B"), row("c", "C"), row("d", "D")], [],
      [{ abstract_id: "a", decision: "oral", note: "Well done", confirmed_at: null, emailed_at: null },
       { abstract_id: "b", decision: "online", confirmed_at: "2026-12-16T10:00:00Z", emailed_at: null },
       { abstract_id: "c", decision: "reject", confirmed_at: "2026-12-16T10:00:00Z", emailed_at: "2026-12-17T10:00:00Z" }],
      [{ abstract_id: "b", environment: "production", doi: "10.5281/zenodo.42" }],
      [{ abstract_id: "b", attendance: "not_attending", publication_consent: true, original_decision: "poster", responded_at: "2027-01-10T12:00:00Z" }],
    );
    const sum = wb.getWorksheet("Abstracts")!;
    const head = (sum.getRow(1).values as any[]).slice(1);
    const col = (name: string) => head.indexOf(name) + 1;
    expect(head.slice(-8, -4)).toEqual(["Provisional decision", "Decision status", "Note to authors", "Provisional DOI"]);
    expect(col("Provisional decision")).toBe(col("Total average") + 1);
    const cells = (r: number) => ["Provisional decision", "Decision status", "Note to authors", "Provisional DOI"].map((n) => sum.getRow(r).getCell(col(n)).value);
    expect(cells(2)).toEqual(["Talk", "Draft", "Well done", ""]);
    expect(cells(3)).toEqual(["Online poster", "Confirmed", "", "10.5281/zenodo.42"]);
    expect(cells(4)).toEqual(["Rejected", "Emailed", "", ""]);
    expect(cells(5)).toEqual(["", "", "", ""]);
    expect(sum.getRow(3).getCell(col("Attendance")).value).toBe("Not attending");
    expect(sum.getRow(3).getCell(col("Publication permission")).value).toBe("CC BY 4.0 permitted");
    expect(sum.getRow(3).getCell(col("Original accepted format")).value).toBe("Physical poster");
    const ses = wb.getWorksheet("Session averages")!;
    const sh = (ses.getRow(1).values as any[]).slice(1);
    expect(sh.slice(-5)).toEqual(["Talks", "Physical posters", "Online posters", "Rejected", "Undecided"]);
    expect((ses.getRow(2).values as any[]).slice(-5)).toEqual([1, 0, 1, 1, 1]);
  });
});
