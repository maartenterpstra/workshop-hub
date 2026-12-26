/** One line of the limited author list a verified co-author may see (get_coauthored_author_lists). */
export type CoAuthorLine = { name: string; author_order: number; is_presenting: boolean; has_email: boolean; is_self: boolean };

/** True when the signed-in co-author is the first listed author with an email: the one who may answer for the abstract. */
export function isFirstContactAuthor(authors: CoAuthorLine[]): boolean {
  const first = [...authors].filter((a) => a.has_email).sort((x, y) => x.author_order - y.author_order)[0];
  return !!first?.is_self;
}

/** Groups the rows of get_coauthored_author_lists by abstract. */
export function groupAuthorLines<T extends { abstract_id: string }>(rows: T[]): Record<string, T[]> {
  const out: Record<string, T[]> = {};
  for (const r of rows) (out[r.abstract_id] ??= []).push(r);
  return out;
}
