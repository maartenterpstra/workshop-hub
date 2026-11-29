/** True when the reviewer submitted the abstract or is listed (by email) as one of its authors. */
export function isAuthorOfAbstract(
  reviewer: { id: string; email: string | null },
  abstract: { submitted_by: string | null; authorEmails: string[] },
): boolean {
  if (abstract.submitted_by && abstract.submitted_by === reviewer.id) return true;
  const e = reviewer.email?.trim().toLowerCase();
  if (!e) return false;
  return abstract.authorEmails.some((a) => a.trim().toLowerCase() === e);
}
