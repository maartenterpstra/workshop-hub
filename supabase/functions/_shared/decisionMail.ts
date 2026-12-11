// Helpers for SOC decision emails: one email per abstract, first author only.

const VALID = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Email of the lowest-ordered author with a valid address, else the submitter's. */
export function firstAuthorEmail(
  authors: { email?: string | null; author_order?: number | null }[],
  submitterEmail?: string | null,
): string | null {
  const ok = (e?: string | null) => !!e && VALID.test(e.trim());
  const first = [...authors]
    .filter((a) => ok(a.email))
    .sort((a, b) => (a.author_order ?? 1e9) - (b.author_order ?? 1e9))[0];
  if (first?.email) return first.email.trim().toLowerCase();
  return submitterEmail && ok(submitterEmail) ? submitterEmail.trim().toLowerCase() : null;
}

export const SCORE_FIELDS: [string, string][] = [
  ["score_novelty", "Novelty"],
  ["score_technical", "Technical quality"],
  ["score_methods", "Methods"],
  ["score_reproducibility", "Reproducibility"],
  ["score_relevance", "Relevance"],
  ["score_fit_session", "Fit to session"],
];

/** Average per criterion (1 decimal) and overall average of those, over reviews that scored. */
export function averageScores(reviews: Record<string, unknown>[]) {
  const per: { label: string; avg: number | null }[] = SCORE_FIELDS.map(([k, label]) => {
    const v = reviews.map((r) => r[k]).filter((x): x is number => typeof x === "number");
    return { label, avg: v.length ? Math.round((v.reduce((s, x) => s + x, 0) / v.length) * 10) / 10 : null };
  });
  const scored = per.filter((p) => p.avg !== null) as { label: string; avg: number }[];
  const overall = scored.length ? Math.round((scored.reduce((s, p) => s + p.avg, 0) / scored.length) * 10) / 10 : null;
  const reviewers = reviews.filter((r) => SCORE_FIELDS.some(([k]) => typeof r[k] === "number")).length;
  return { per: scored, overall, reviewers };
}

export interface MailSection { abstractId: string; kind: string; subject: string; body: string }

/** One merged email per recipient (case-insensitive), keeping input order. */
export function groupByRecipient<T extends { to: string }>(items: T[]): { to: string; items: T[] }[] {
  const m = new Map<string, T[]>();
  for (const it of items) {
    const k = it.to.trim().toLowerCase();
    if (!m.has(k)) m.set(k, []);
    m.get(k)!.push(it);
  }
  return [...m].map(([to, items]) => ({ to, items }));
}

/** Wraps one or more abstract sections into a single email. */
export function mergeSections(sections: MailSection[]): { subject: string; body: string } {
  const sign = `\n\nKind regards,\nThe AIinRT2027 Scientific Organizing Committee`;
  if (sections.length === 1) return { subject: sections[0].subject, body: `Dear first author,\n\n${sections[0].body}${sign}` };
  const accepted = sections.some((s) => s.kind === "oral" || s.kind === "online");
  const subject = `AIinRT2027: decisions on your ${sections.length} abstracts${accepted ? " (including an acceptance)" : ""}`;
  const parts = sections.map((s, i) => `=== Abstract ${i + 1} of ${sections.length} ===\n\n${s.body}`);
  return { subject, body: `Dear first author,\n\nYou are the first author of ${sections.length} abstracts submitted to AIinRT2027. The decisions and anonymous reviewer feedback for each are below.\n\n${parts.join("\n\n")}${sign}` };
}
