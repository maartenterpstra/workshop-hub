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

const SCORE_KEYS = ["score_technical", "score_relevance", "score_novelty", "score_reproducibility", "score_fit_session"];
/** Same available-category / equal-reviewer average as src/lib/scoring.ts. */
export function nominationScore(reviews: Record<string, unknown>[]): number | null {
  const averages = reviews.flatMap((review) => {
    const values = SCORE_KEYS.map((key) => review[key]).filter((v): v is number => typeof v === "number" && Number.isFinite(v));
    return values.length ? [values.reduce((sum, v) => sum + v, 0) / values.length] : [];
  });
  return averages.length ? averages.reduce((sum, v) => sum + v, 0) / averages.length : null;
}
