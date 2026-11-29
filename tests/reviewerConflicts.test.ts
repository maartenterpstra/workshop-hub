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
