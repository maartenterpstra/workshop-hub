/** Lowercase, accent-free, letters-only name for comparing people. */
export function normName(n: string | null | undefined): string {
  return (n ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ł/gi, "l").toLowerCase().replace(/[^a-z]+/g, " ").trim();
}

/** True when the reviewer submitted the abstract, or is listed as an author by email or by full name (at least two words). */
export function isAuthorOfAbstract(
  reviewer: { id: string; email: string | null; name?: string | null },
  abstract: { submitted_by: string | null; authorEmails: string[]; authorNames?: string[] },
): boolean {
  if (abstract.submitted_by && abstract.submitted_by === reviewer.id) return true;
  const e = reviewer.email?.trim().toLowerCase();
  if (e && abstract.authorEmails.some((a) => a.trim().toLowerCase() === e)) return true;
  const n = normName(reviewer.name);
  if (!n.includes(" ")) return false;
  return (abstract.authorNames ?? []).some((a) => normName(a) === n);
}
