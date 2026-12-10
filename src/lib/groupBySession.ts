export interface Rankable { id: string; title: string; avgScore: number | null }

/** Groups items per session (in the given session order, unknown last) and ranks each group by average score, highest first. */
export function groupBySession<T extends Rankable>(
  items: T[], sessionIdOf: (item: T) => string | null | undefined, sessionOrder: string[],
): { sessionId: string | null; items: T[] }[] {
  const groups = new Map<string | null, T[]>();
  for (const it of items) {
    const s = sessionIdOf(it);
    const key = s && sessionOrder.includes(s) ? s : null;
    groups.set(key, [...(groups.get(key) ?? []), it]);
  }
  const rank = (a: T, b: T) => (b.avgScore ?? -Infinity) - (a.avgScore ?? -Infinity) || a.title.localeCompare(b.title);
  return [...sessionOrder, null].filter((k) => groups.has(k)).map((k) => ({ sessionId: k, items: [...groups.get(k)!].sort(rank) }));
}
