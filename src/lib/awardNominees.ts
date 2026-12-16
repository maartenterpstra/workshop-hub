export interface AwardCandidate {
  id: string;
  session: string | null;
  score: number | null;
  decision: string | undefined;
  status: string;
}
export interface AwardNomination { session: string; tied: boolean }

/** Derive nominees from exact SOC averages; never use displayed rounded scores. */
export function awardNominees(candidates: AwardCandidate[]): Map<string, AwardNomination> {
  const sessions = new Map<string, AwardCandidate[]>();
  for (const c of candidates) {
    if (c.decision !== "oral" || c.status === "withdrawn" || !c.session || typeof c.score !== "number" || !Number.isFinite(c.score)) continue;
    const peers = sessions.get(c.session) ?? [];
    peers.push(c);
    sessions.set(c.session, peers);
  }
  const result = new Map<string, AwardNomination>();
  for (const [session, peers] of sessions) {
    const top = Math.max(...peers.map((c) => c.score!));
    const leaders = peers.filter((c) => c.score === top);
    for (const c of leaders) result.set(c.id, { session, tied: leaders.length > 1 });
  }
  return result;
}
