import { describe, expect, test } from "bun:test";
import { isOwnAbstract, isRlsRefusal } from "../src/lib/ownAbstract";

describe("isOwnAbstract", () => {
  test("the submitter cannot decide their own abstract", () => {
    expect(isOwnAbstract({ submitted_by: "u1", authors: [] }, "u1", "a@x.org")).toBe(true);
  });
  test("a listed author is matched by email, ignoring case and spaces", () => {
    expect(isOwnAbstract({ submitted_by: "u2", authors: [{ email: "  M.Maspero@UMCUtrecht.nl " }] }, "u1", "m.maspero@umcutrecht.nl")).toBe(true);
  });
  test("a single nested author object is handled", () => {
    expect(isOwnAbstract({ submitted_by: "u2", authors: { email: "a@x.org" } }, "u1", "A@x.org")).toBe(true);
  });
  test("an unrelated admin may decide", () => {
    expect(isOwnAbstract({ submitted_by: "u2", authors: [{ email: "b@x.org" }, { email: null }] }, "u1", "a@x.org")).toBe(false);
  });
  test("missing emails never match", () => {
    expect(isOwnAbstract({ submitted_by: "u2", authors: [{ email: null }, { email: "" }] }, "u1", "")).toBe(false);
  });
});

describe("isRlsRefusal", () => {
  test("recognises the database refusal", () => {
    expect(isRlsRefusal({ code: "42501", message: "x" })).toBe(true);
    expect(isRlsRefusal({ message: 'new row violates row-level security policy for table "abstract_decisions"' })).toBe(true);
    expect(isRlsRefusal({ code: "23505", message: "duplicate" })).toBe(false);
  });
});
