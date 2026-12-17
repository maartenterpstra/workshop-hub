// Shared daily email budget. One "send" = one API call (one email, possibly to several "To" addresses).
export const DAILY_LIMIT = 100;
export const CONFIRMATION_RESERVE = 15;

/** How many sends are still allowed. Bulk/admin sends cannot use the reserve kept for author confirmations. */
export function remainingBudget(sentLast24h: number, kind: "bulk" | "confirmation", limit = DAILY_LIMIT, reserve = CONFIRMATION_RESERVE): number {
  const cap = kind === "bulk" ? limit - reserve : limit;
  return Math.max(0, cap - sentLast24h);
}

/** One email = one recipient and subject; an email covering several abstracts has several log rows. */
export function countSends(rows: { recipient_email?: string | null; subject?: string | null }[]): number {
  return new Set(rows.map((r) => `${(r.recipient_email ?? "").trim().toLowerCase()}\n${r.subject ?? ""}`)).size;
}

/** Count successful sends in the last 24h, counting a merged email once. */
export async function sentLast24h(admin: any): Promise<number> {
  const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const rows: any[] = [];
  for (let offset = 0; ; ) {
    const { data, error } = await admin.from("email_log").select("id, recipient_email, subject").eq("status", "sent").gte("sent_at", since).order("id").range(offset, offset + 999);
    if (error) throw error;
    if (!data?.length) break;
    rows.push(...data);
    offset += data.length;
  }
  return countSends(rows);
}

/** Group addresses for one email (deduped, lowercase, max 50 per Resend call). */
export function groupRecipients(emails: (string | null | undefined)[], max = 50): string[][] {
  const set = [...new Set(emails.map((e) => (e ?? "").trim().toLowerCase()).filter((e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)))];
  const out: string[][] = [];
  for (let i = 0; i < set.length; i += max) out.push(set.slice(i, i + max));
  return out;
}
