import { describe, expect, test } from "bun:test";
import { reassignSession } from "../src/lib/sessionReassignment";

const initial = {
  topic_id: "S1",
  original_topic_id: null,
  second_topic_id: "S2",
};

describe("SOC session reassignment", () => {
  test("allows a category the authors did not suggest and changes no other fields", () => {
    expect(reassignSession(initial, "S6")).toEqual({
      topic_id: "S6",
      original_topic_id: "S1",
      second_topic_id: "S2",
    });
  });

  test("keeps the author's original category across repeated moves", () => {
    const moved = reassignSession(initial, "S6");
    expect(reassignSession(moved, "S4")).toEqual({
      topic_id: "S4",
      original_topic_id: "S1",
      second_topic_id: "S2",
    });
  });

  test("clears the moved-from marker when the original category is restored", () => {
    const moved = reassignSession(initial, "S6");
    expect(reassignSession(moved, "S1")).toEqual({
      topic_id: "S1",
      original_topic_id: null,
      second_topic_id: "S2",
    });
  });

  test("allows the second-choice category without violating the distinct-category rule", () => {
    const moved = reassignSession(initial, "S2");
    expect(moved.topic_id).toBe("S2");
    expect(moved.second_topic_id).toBeNull();
    expect(moved.original_topic_id).toBe("S1");
  });
});
