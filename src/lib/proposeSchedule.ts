import { programDays, type ProgramDay } from "@/data/program";

/** Format from the Program page: 30-min expert talk, then proffered papers of 9 min + 3 min discussion. */
export const EXPERT_TALK_MIN = 30;
export const PAPER_SLOT_MIN = 12;
/** Standard number of talks per session; the timetable in src/data/program.ts is written for this. */
export const PAPERS_PER_SESSION = 5;
/** A session may take one extra talk; it then runs PAPER_SLOT_MIN longer. */
export const MAX_PAPERS_PER_SESSION = 6;
/** At most this many sessions may be extended in the whole programme. */
export const MAX_EXTENDED_SESSIONS = 2;
/** Rows that keep their end time and get shorter when earlier sessions run long. */
export const ABSORBING_ROWS = ["Awards & closing", "Refreshments"];

export type SessionInfo = { id: string; title: string; time: string };
/** Number of talks per session id. */
export type TalkCounts = Record<string, number>;

const toMin = (t: string) => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };
const fmt = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
const RANGE = /^(\d{1,2}:\d{2})–(\d{1,2}:\d{2})$/;

const extraMin = (n: number | undefined) =>
  Math.max(0, Math.min(n ?? 0, MAX_PAPERS_PER_SESSION) - PAPERS_PER_SESSION) * PAPER_SLOT_MIN;

/**
 * The timetable with extended sessions: a session with a sixth talk ends 12 min later and every later
 * row that day starts 12 min later. The absorbing row keeps its end time and the rows after it do not move,
 * so day 2 still ends at 17:00. Rows without a time range ("from 19:00") are untouched.
 */
export function shiftedProgramme(days: ProgramDay[], talks: TalkCounts = {}): ProgramDay[] {
  return days.map((day) => {
    let shift = 0;
    let absorbed = false;
    const rows = day.rows.map((r) => {
      const m = r.time.match(RANGE);
      if (!m || absorbed) return r;
      const start = toMin(m[1]) + shift;
      let end = toMin(m[2]) + shift;
      if (r.kind === "session") {
        const extra = extraMin(talks[r.id]);
        end += extra;
        shift += extra;
      } else if (r.kind === "item" && ABSORBING_ROWS.includes(r.label)) {
        end = Math.max(toMin(m[2]), start);
        absorbed = true;
      }
      return { ...r, time: `${fmt(start)}–${fmt(end)}` };
    });
    return { ...day, rows };
  });
}

const sessionsOf = (days: ProgramDay[]): SessionInfo[] =>
  days.flatMap((d) => d.rows.flatMap((r) => (r.kind === "session" ? [{ id: r.id, title: r.title, time: r.time }] : [])));

/** Sessions with the standard (five-talk) times. */
export const sessions: SessionInfo[] = sessionsOf(programDays);
/** Sessions with times adjusted for the given number of talks. */
export const sessionsFor = (talks: TalkCounts): SessionInfo[] => sessionsOf(shiftedProgramme(programDays, talks));

export type Candidate = { abstractId: string; topic: string | null; score: number | null; decision: "oral" };
export type Slot = { abstractId: string; sessionId: string; kind: "oral"; position: number; startTime: string | null; endTime: string | null; overCapacity?: boolean };

export const countTalks = (slots: { sessionId: string }[]): TalkCounts =>
  slots.reduce<TalkCounts>((acc, s) => ({ ...acc, [s.sessionId]: (acc[s.sessionId] ?? 0) + 1 }), {});

/** Start/end time of the n-th (0-based) paper in a session, given how many talks each session holds. */
export function paperTime(sessionId: string, position: number, talks: TalkCounts = {}): { start: string; end: string } | null {
  const s = sessionsFor(talks).find((x) => x.id === sessionId);
  if (!s) return null;
  const start = toMin(s.time.split("–")[0]) + EXPERT_TALK_MIN + position * PAPER_SLOT_MIN;
  return { start: fmt(start), end: fmt(start + PAPER_SLOT_MIN) };
}

export const sessionForTopic = (topic: string | null) =>
  sessions.find((s) => s.title === topic)?.id ?? sessions[0]?.id ?? "S1";

/** Recompute positions and times; talks beyond MAX_PAPERS_PER_SESSION are flagged over capacity (no time). */
export function retime(slots: Slot[]): Slot[] {
  const talks = countTalks(slots);
  const out: Slot[] = [];
  for (const s of sessions) {
    slots.filter((x) => x.sessionId === s.id).sort((a, b) => a.position - b.position).forEach((x, i) => {
      const over = i >= MAX_PAPERS_PER_SESSION;
      const t = over ? null : paperTime(s.id, i, talks);
      out.push({ ...x, kind: "oral", position: i, startTime: t?.start ?? null, endTime: t?.end ?? null, overCapacity: over });
    });
  }
  return out;
}

/** Sessions holding more accepted talks than MAX_PAPERS_PER_SESSION. */
export const overfullSessions = (slots: { sessionId: string }[]) => {
  const talks = countTalks(slots);
  return sessions.filter((s) => (talks[s.id] ?? 0) > MAX_PAPERS_PER_SESSION).map((s) => s.id);
};

/** Sessions that run 12 minutes longer because they hold a sixth talk. */
export const extendedSessions = (talks: TalkCounts) =>
  sessions.filter((s) => (talks[s.id] ?? 0) > PAPERS_PER_SESSION).map((s) => s.id);

/** Reasons the timetable cannot be published; empty when it is fine. */
export function timetableProblems(talks: TalkCounts): string[] {
  const out: string[] = [];
  const over = sessions.filter((s) => (talks[s.id] ?? 0) > MAX_PAPERS_PER_SESSION).map((s) => s.id);
  if (over.length) out.push(`More than ${MAX_PAPERS_PER_SESSION} talks in ${over.join(", ")}.`);
  const ext = extendedSessions(talks);
  if (ext.length > MAX_EXTENDED_SESSIONS) out.push(`${ext.length} sessions have a sixth talk (${ext.join(", ")}); at most ${MAX_EXTENDED_SESSIONS} can be extended.`);
  return out;
}

/** A schedule can be published only when no session is over capacity and at most two are extended. */
export const canPublish = (slots: { sessionId: string }[]) => slots.length > 0 && timetableProblems(countTalks(slots)).length === 0;

/** Order within a session: lowest accepted score first, building up to the highest. */
export const byAscendingScore = (a: { score: number | null }, b: { score: number | null }) => (a.score ?? -1) - (b.score ?? -1);

/**
 * Every accepted abstract becomes a talk in its topic's session, lowest score first and the best talk last.
 * When a session holds more talks than fit, the lowest-scoring extras go to the end, where they are flagged over capacity.
 */
export function proposeSchedule(cands: Candidate[]): Slot[] {
  const sorted = sessions.flatMap((s) => {
    const best = cands.filter((c) => sessionForTopic(c.topic) === s.id).sort((a, b) => byAscendingScore(b, a));
    return [...best.slice(0, MAX_PAPERS_PER_SESSION).reverse(), ...best.slice(MAX_PAPERS_PER_SESSION)];
  });
  return retime(sorted.map((c, i) => ({ abstractId: c.abstractId, sessionId: sessionForTopic(c.topic), kind: "oral" as const,
    position: i, startTime: null, endTime: null })));
}
