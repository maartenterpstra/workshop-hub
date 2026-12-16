import { describe, expect, test } from "bun:test";
import { abstractStatusFor, decisionAfterAttendance } from "../src/lib/decisionFormats";

describe("attendance determines the effective accepted format", () => {
  test("a talk without a presenter becomes an online poster", () => {
    expect(decisionAfterAttendance("oral", false)).toBe("online");
  });
  test("a physical poster without a presenter becomes an online poster", () => {
    expect(decisionAfterAttendance("poster", false)).toBe("online");
  });
  test("an attending presenter restores the original accepted format", () => {
    expect(decisionAfterAttendance("oral", true)).toBe("oral");
    expect(decisionAfterAttendance("poster", true)).toBe("poster");
  });
  test("an online poster stays online regardless of attendance", () => {
    expect(decisionAfterAttendance("online", true)).toBe("online");
    expect(decisionAfterAttendance("online", false)).toBe("online");
  });
  test("abstract statuses distinguish physical and online posters", () => {
    expect(abstractStatusFor("poster")).toBe("accepted_poster");
    expect(abstractStatusFor("online")).toBe("accepted_online");
  });
});
