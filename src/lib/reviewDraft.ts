export const DRAFT_KEYS = [
  "score_technical", "score_relevance", "score_novelty", "score_reproducibility", "score_fit_session",
  "recommendation", "feedback_value", "feedback_improve", "feedback_tips", "comments_for_soc",
] as const;

/** Keep only the fields a draft may hold. */
export function pickDraft(row: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const k of DRAFT_KEYS) if (row[k] !== undefined) out[k] = row[k];
  return out;
}

/** A saved draft wins over the stored review (or the empty form); the review id is never taken from a draft. */
export function mergeDraft<T extends Record<string, unknown>>(base: T, draft: Record<string, unknown> | null | undefined): T {
  if (!draft) return base;
  return { ...base, ...pickDraft(draft) };
}

export type ReviewState = "not_started" | "draft" | "submitted" | "submitted_with_draft";

/** Where a review stands: a draft only counts as pending changes when it is newer than the submitted review. */
export function reviewState(submittedAt: Date | string | null | undefined, draftAt: Date | string | null | undefined): ReviewState {
  const s = submittedAt ? new Date(submittedAt).getTime() : null;
  const d = draftAt ? new Date(draftAt).getTime() : null;
  if (s === null) return d === null ? "not_started" : "draft";
  return d !== null && d > s ? "submitted_with_draft" : "submitted";
}

/** A typed score counts only when it is a single digit 1–5; anything else keeps the current score. */
export function parseScoreKey(key: string, current: number | null): number | null {
  return /^[1-5]$/.test(key) ? Number(key) : current;
}
