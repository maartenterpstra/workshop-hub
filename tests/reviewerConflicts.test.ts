import { describe, expect, test } from "bun:test";
import { isAuthorOfAbstract } from "../src/lib/reviewerConflicts";

const abs = { submitted_by: "u1", authorEmails: ["Jane.Doe@Example.org ", "x@y.nl"] };
describe("reviewer is not an author", () => {
  test("submitter is excluded", () => expect(isAuthorOfAbstract({ id: "u1", email: null }, abs)).toBe(true));
  test("co-author email matches case-insensitively", () =>
    expect(isAuthorOfAbstract({ id: "u2", email: "jane.doe@example.org" }, abs)).toBe(true));
  test("unrelated reviewer is allowed", () =>
    expect(isAuthorOfAbstract({ id: "u3", email: "other@example.org" }, abs)).toBe(false));
});

describe("reviewer name matches a listed author", () => {
  const a = { submitted_by: "u1", authorEmails: [], authorNames: ["Konrad Stawiski", "Barbara Knäusl"] };
  test("same full name with a different email is a conflict", () =>
    expect(isAuthorOfAbstract({ id: "u9", email: "k@other.pl", name: "konrad  stawiski" }, a)).toBe(true));
  test("accents are ignored", () =>
    expect(isAuthorOfAbstract({ id: "u9", email: null, name: "Barbara Knausl" }, a)).toBe(true));
  test("a single-word name never matches", () =>
    expect(isAuthorOfAbstract({ id: "u9", email: null, name: "Konrad" }, { ...a, authorNames: ["Konrad"] })).toBe(false));
});
