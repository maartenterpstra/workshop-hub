import { describe, expect, test } from "bun:test";
import ExcelJS from "exceljs";
import { buildAbstractsWorkbook } from "../src/lib/excelExport";

describe("equal-weight Excel export", () => {
  test("stored averages and decision columns survive Excel serialization without a weighted column", async () => {
    const review = { score_technical: 4, score_relevance: 4, score_novelty: 4, score_reproducibility: 1, score_fit_session: 4, recommendation: "accept" };
    const original = buildAbstractsWorkbook([
      { id: "a", abstract_number: 1, title: "Example", status: "submitted", topic: { name: "S1" }, authors: [], assignments: [{ status: "done", reviews: [review] }] },
    ], [], [{ abstract_id: "a", decision: "oral", note: "Decision note" }], [{ abstract_id: "a", environment: "production", doi: "10.5281/zenodo.42" }]);
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(await original.xlsx.writeBuffer());
    for (const name of ["Abstracts", "Reviews", "Session averages"]) {
      const sheet = wb.getWorksheet(name)!;
      const headers = (sheet.getRow(1).values as string[]).slice(1);
      expect(headers).not.toContain("Weighted average");
      const value = (label: string) => sheet.getRow(2).getCell(headers.indexOf(label) + 1).value;
      expect(value(name === "Reviews" ? "Review average" : "Total average")).toBe(3.4);
      expect(value(name === "Reviews" ? "Reproducibility" : "Avg Reproducibility")).toBe(1);
      if (name === "Abstracts") {
        expect(value("Provisional decision")).toBe("Talk");
        expect(value("Note to authors")).toBe("Decision note");
        expect(value("Provisional DOI")).toBe("10.5281/zenodo.42");
      }
      if (name === "Reviews") {
        expect(value("Recommendation")).toBe("accept");
        expect(sheet.getRow(3).getCell(headers.indexOf("Review average") + 1).value).toBe(3.4);
      }
      if (name === "Session averages") expect(value("Talks")).toBe(1);
    }
    expect(wb.getWorksheet("Notes")!.getCell("B2").value).toContain("20% each");
    expect(wb.getWorksheet("Notes")!.getCell("B3").value).toContain("final for authors only once emailed");
  });
});