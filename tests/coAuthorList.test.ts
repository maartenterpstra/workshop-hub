import { describe, expect, test } from "bun:test";
import { groupAuthorLines, isFirstContactAuthor } from "../src/lib/coAuthorList";

const line = (author_order: number, has_email: boolean, is_self: boolean) => ({ name: `A${author_order}`, author_order, is_presenting: false, has_email, is_self });

describe("who may answer for a co-authored abstract", () => {
  test("the first author with an email, when that is the signed-in user", () =>
    expect(isFirstContactAuthor([line(2, true, false), line(1, true, true)])).toBe(true));
  test("authors without an email are skipped", () =>
    expect(isFirstContactAuthor([line(1, false, false), line(2, true, true)])).toBe(true));
  test("a later co-author may not answer", () =>
    expect(isFirstContactAuthor([line(1, true, false), line(2, true, true)])).toBe(false));
  test("no emails means nobody", () => expect(isFirstContactAuthor([line(1, false, false)])).toBe(false));
});

test("author lines are grouped per abstract", () => {
  const g = groupAuthorLines([{ abstract_id: "a", n: 1 }, { abstract_id: "b", n: 2 }, { abstract_id: "a", n: 3 }]);
  expect(g.a.map((x) => x.n)).toEqual([1, 3]);
  expect(g.b).toHaveLength(1);
});
