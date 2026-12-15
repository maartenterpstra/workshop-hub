// Mirrors private.is_own_abstract in the database: an abstract is "own" when the
// user submitted it or is listed as an author by email (trimmed, case-insensitive).
export interface OwnCheckAbstract {
  submitted_by: string | null;
  authors?: { email: string | null }[] | { email: string | null } | null;
}

const norm = (e: string | null | undefined) => (e ?? "").trim().toLowerCase();

export function isOwnAbstract(a: OwnCheckAbstract, userId: string | null | undefined, userEmail: string | null | undefined): boolean {
  if (userId && a.submitted_by === userId) return true;
  const mine = norm(userEmail);
  if (!mine) return false;
  const list = Array.isArray(a.authors) ? a.authors : a.authors ? [a.authors] : [];
  return list.some((au) => norm(au.email) === mine);
}

/** Supabase/Postgres error raised when row-level security refuses a write. */
export const isRlsRefusal = (error: { code?: string; message?: string } | null | undefined) =>
  error?.code === "42501" || /row-level security/i.test(error?.message ?? "");
