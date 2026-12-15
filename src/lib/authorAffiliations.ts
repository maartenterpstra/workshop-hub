/** Authors with numbered affiliations: identical affiliations are listed once, in order of first appearance. */
export type AuthorInput = { name: string; affiliation?: string | null };
export type GroupedAuthors = { authors: { name: string; refs: number[] }[]; affiliations: string[] };

const key = (s: string) => s.toLowerCase().replace(/\s+/g, " ").replace(/[\s.,;]+$/g, "").trim();
const clean = (s: string) => s.replace(/\s+/g, " ").replace(/[\s.,;]+$/g, "").trim();

export function groupAffiliations(list: AuthorInput[]): GroupedAuthors {
  const affiliations: string[] = [];
  const index = new Map<string, number>();
  const authors = list.map((a) => {
    const refs: number[] = [];
    for (const part of (a.affiliation ?? "").split(";")) {
      const k = key(part);
      if (!k) continue;
      if (!index.has(k)) { affiliations.push(clean(part)); index.set(k, affiliations.length); }
      const n = index.get(k)!;
      if (!refs.includes(n)) refs.push(n);
    }
    return { name: a.name.trim(), refs };
  });
  return { authors, affiliations };
}
