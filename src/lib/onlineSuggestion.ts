import type { Decision } from "@/lib/decisionFormats";

/** Suggested non-talk outcome at the two inclusive score cutoffs. */
export function suggestedNonTalkDecision(avg: number | null, physicalThreshold: number, onlineThreshold: number): Exclude<Decision, "oral"> | null {
  if (avg == null) return null;
  if (avg >= physicalThreshold) return "poster";
  if (avg >= onlineThreshold) return "online";
  return "reject";
}

export function suggestionFor(avg: number | null, decision: string | undefined, physicalThreshold: number, onlineThreshold: number) {
  if (decision === "oral") return null;
  const suggested = suggestedNonTalkDecision(avg, physicalThreshold, onlineThreshold);
  return suggested && suggested !== decision ? suggested : null;
}
