import { describe, expect, test } from "bun:test";
import { programDays } from "../src/data/program";
import { proposeSchedule, paperTime, canPublish, shiftedProgramme, timetableProblems, countTalks } from "../src/lib/proposeSchedule";

const TOPIC: Record<string, string> = {
  S1: "Segmentation & Registration", S2: "Reconstruction & Synthesis", S3: "Foundation Models, Text, Explainability & Uncertainty",
  S4: "Dose & Adaptive Workflows", S5: "Clinical Predictions & Outcomes", S6: "Implementation, QA & Ethics",
};
const oral = (id: string, score: number, s = "S1") => ({ abstractId: id, topic: TOPIC[s], score, decision: "oral" as const });
const many = (n: number, s = "S1") => Array.from({ length: n }, (_, i) => oral(`${s}-${i + 1}`, i + 1, s));
const timeOf = (talks: Record<string, number>, label: string) =>
  shiftedProgramme(programDays, talks).flatMap((d) => d.rows).find((r) => (r.kind === "session" ? r.id : r.label) === label)!.time;

describe("proposeSchedule", () => {
  test("a sixth talk is scheduled; a seventh is over capacity, never a poster", () => {
    const six = proposeSchedule(many(6));
    expect(six.every((s) => s.kind === "oral" && !s.overCapacity)).toBe(true);
    expect(six[5].startTime).toBe("11:00");
    expect(six[5].endTime).toBe("11:12");
    const seven = proposeSchedule(many(7));
    expect(seven.filter((s) => s.overCapacity).map((s) => s.abstractId)).toEqual(["S1-1"]); // the lowest score is the one that does not fit
    expect(seven.slice(0, 6).map((s) => s.abstractId)).toEqual(["S1-2", "S1-3", "S1-4", "S1-5", "S1-6", "S1-7"]);
  });

  test("publishing is blocked by a seventh talk or by more than two extended sessions", () => {
    expect(canPublish(proposeSchedule(many(5)))).toBe(true);
    expect(canPublish(proposeSchedule(many(6)))).toBe(true);
    expect(canPublish(proposeSchedule(many(7)))).toBe(false);
    expect(canPublish(proposeSchedule([...many(6, "S1"), ...many(6, "S6")]))).toBe(true);
    expect(canPublish(proposeSchedule([...many(6, "S1"), ...many(6, "S3"), ...many(6, "S6")]))).toBe(false);
    expect(timetableProblems({ S1: 6, S3: 6, S6: 6 }).length).toBe(1);
    expect(timetableProblems({ S6: 6 })).toEqual([]);
  });

  test("talks run from the lowest accepted score to the highest, starting right after the 30-minute expert talk", () => {
    const slots = proposeSchedule([oral("high", 4.5), oral("low", 2), oral("mid", 3.8)]);
    expect(slots.map((s) => s.abstractId)).toEqual(["low", "mid", "high"]);
    const first = slots.find((s) => s.position === 0 && s.kind === "oral")!;
    expect(first.abstractId).toBe("low");
    expect(first.startTime).toBe("10:00"); // S1 starts 09:30
    expect(first.endTime).toBe("10:12");
  });

  test("the fifth paper ends exactly when the 90-minute session ends", () => {
    expect(paperTime("S1", 4)).toEqual({ start: "10:48", end: "11:00" });
  });
});

describe("timetable with a sixth talk", () => {
  test("five talks everywhere leaves the timetable unchanged", () => {
    expect(shiftedProgramme(programDays, {})).toEqual(programDays);
    expect(shiftedProgramme(programDays, { S1: 5, S6: 5 })).toEqual(programDays);
  });

  test("six talks in S6: later items move 12 min, Awards & closing is cut, day 2 still ends at 17:00", () => {
    const t = { S6: 6 };
    expect(timeOf(t, "S6")).toBe("14:00–15:42");
    expect(timeOf(t, "Keynote 2")).toBe("15:57–16:42");
    expect(timeOf(t, "Awards & closing")).toBe("16:42–17:00");
    expect(timeOf(t, "Farewell borrel")).toBe("17:00–18:30");
    expect(timeOf(t, "S5")).toBe("11:15–12:45");
    expect(timeOf(t, "S1")).toBe("09:30–11:00");
  });

  test("six talks in S1: the rest of day 1 moves, refreshments still end at 17:30, dinner stays", () => {
    const t = { S1: 6 };
    expect(timeOf(t, "S1")).toBe("09:30–11:12");
    expect(timeOf(t, "S2")).toBe("11:42–13:12");
    expect(timeOf(t, "Lunch")).toBe("13:12–14:27");
    expect(timeOf(t, "S3")).toBe("14:27–15:57");
    expect(timeOf(t, "Keynote 1")).toBe("16:12–16:57");
    expect(timeOf(t, "Refreshments")).toBe("16:57–17:30");
    expect(timeOf(t, "Optional: social dinner")).toBe("from 19:00");
    expect(timeOf(t, "S4")).toBe("09:15–10:45");
  });

  test("two extended sessions on day 2 shift by 24 min and talks in later sessions follow", () => {
    const t = { S4: 6, S6: 6 };
    expect(timeOf(t, "S5")).toBe("11:27–12:57");
    expect(timeOf(t, "S6")).toBe("14:12–15:54");
    expect(timeOf(t, "Awards & closing")).toBe("16:54–17:00");
    expect(paperTime("S5", 0, t)).toEqual({ start: "11:57", end: "12:09" });
    const slots = proposeSchedule([...many(6, "S4"), ...many(6, "S6")]);
    expect(countTalks(slots)).toEqual({ S4: 6, S6: 6 });
    expect(slots.find((s) => s.sessionId === "S6" && s.position === 5)!.endTime).toBe("15:54");
  });
});
