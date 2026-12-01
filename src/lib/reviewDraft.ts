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
