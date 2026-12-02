import { test, expect } from "bun:test";
import { toList } from "../src/lib/toList";
test("no review gives empty list", () => { expect(toList(null)).toEqual([]); expect(toList(undefined)).toEqual([]); });
test("single review becomes a one-item list", () => { expect(toList({ id: "a" })).toEqual([{ id: "a" }]); });
test("list stays a list", () => { expect(toList([{ id: "a" }, { id: "b" }])).toHaveLength(2); });
