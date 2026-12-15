export interface AuthorDecisionRow {
  abstract_id: string;
  decision: string;
  note: string | null;
  emailed_at?: string | null;
}

/** Only decisions officially sent from the SOC page (emailed_at set) may be shown to authors. */
export function officialDecisionsMap(rows: AuthorDecisionRow[] | null | undefined): Record<string, { decision: string; note: string | null }> {
  const out: Record<string, { decision: string; note: string | null }> = {};
  for (const r of rows ?? []) {
    if (!r.emailed_at) continue;
    out[r.abstract_id] = { decision: r.decision, note: r.note };
  }
  return out;
}