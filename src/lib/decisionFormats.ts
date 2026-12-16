export type Decision = "oral" | "poster" | "online" | "reject";
export type AcceptedDecision = Exclude<Decision, "reject">;

export const DECISION_LABEL: Record<Decision, string> = {
  oral: "Talk",
  poster: "Physical poster",
  online: "Online poster",
  reject: "Rejected",
};

export const AUTHOR_DECISION_LABEL: Record<Decision, string> = {
  oral: "accepted for an oral presentation",
  poster: "accepted as a physical poster",
  online: "accepted as an online poster",
  reject: "not accepted",
};

export const isAcceptedDecision = (decision?: string | null): decision is AcceptedDecision =>
  decision === "oral" || decision === "poster" || decision === "online";

export const abstractStatusFor = (decision: Decision) => ({
  oral: "accepted_oral",
  poster: "accepted_poster",
  online: "accepted_online",
  reject: "rejected",
} as const)[decision];

/** Latest attendance answer determines the effective format before the response deadline. */
export function decisionAfterAttendance(original: AcceptedDecision, attending: boolean): AcceptedDecision {
  return original === "online" || attending ? original : "online";
}
