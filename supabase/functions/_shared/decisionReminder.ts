import { decisionRecipients, firstAuthorEmail, firstAuthorName } from "./decisionMail.ts";

export const RESPONSE_REMINDER_KIND = "response_reminder";
export const RESPONSE_REMINDER_URL = "https://aiinrt.org/my-abstracts";
export const RESPONSE_REMINDER_DEADLINE = "15 January 2027, 23:59 Amsterdam time";
export const RESPONSE_REMINDER_SUBJECT = "AIinRT2027 reminder: confirm participation by 15 January";
export const REMINDER_DUPLICATE_WINDOW_MS = 24 * 60 * 60 * 1000;

const lower = (e?: string | null) => (e ?? "").trim().toLowerCase();
const clean = (s: string) => s.replace(/[\r\n]+/g, " ").trim();

const FORMAT_LABEL: Record<string, string> = {
  oral: "Talk",
  poster: "Physical poster",
  online: "Online poster",
};

export interface ReminderAuthor {
  name?: string | null;
  email?: string | null;
  author_order?: number | null;
  is_presenting?: boolean | null;
}

export interface ReminderCandidate {
  id: string;
  abstractNumber: number | null;
  title: string;
  kind: string;
  authors: ReminderAuthor[];
  submitterEmail?: string | null;
  submitterName?: string | null;
  confirmed: boolean;
  emailed: boolean;
  withdrawn: boolean;
  response?: { attendance: "attending" | "not_attending" } | null;
}

export interface ReminderTarget {
  abstractId: string;
  abstractNumber: number | null;
  title: string;
  kind: string;
  to: string;
  name: string;
  copy: boolean;
}

/** Only officially emailed, accepted and completely unanswered abstracts produce reminders. */
export function unansweredReminderTargets(rows: ReminderCandidate[]): ReminderTarget[] {
  const targets: ReminderTarget[] = [];
  for (const row of rows) {
    if (!row.confirmed || !row.emailed || row.withdrawn || row.response || !["oral", "poster", "online"].includes(row.kind)) continue;
    const authors = row.authors ?? [];
    const first = firstAuthorEmail(authors, row.submitterEmail);
    for (const address of decisionRecipients(authors, row.submitterEmail)) {
      const author = authors.find((a) => lower(a.email) === address && a.name?.trim());
      const name = author?.name?.trim()
        ?? (lower(row.submitterEmail) === address ? row.submitterName?.trim() : undefined)
        ?? (address === first ? firstAuthorName(authors) : "author");
      targets.push({
        abstractId: row.id,
        abstractNumber: row.abstractNumber,
        title: clean(row.title),
        kind: row.kind,
        to: address,
        name: clean(name).slice(0, 200) || "author",
        copy: address !== first,
      });
    }
  }
  return targets;
}

/** Recipients with a successful reminder in the last 24 hours; failed attempts never suppress a retry. */
export function recentReminderRecipients(
  logs: { recipient_email?: string | null; sent_at: string; status: string; kind: string }[],
  now = Date.now(),
): Set<string> {
  const recent = new Set<string>();
  for (const log of logs) {
    const stamp = Date.parse(log.sent_at);
    if (log.kind !== RESPONSE_REMINDER_KIND || log.status !== "sent" || !Number.isFinite(stamp)) continue;
    if (stamp >= now - REMINDER_DUPLICATE_WINDOW_MS && stamp <= now + 60_000 && log.recipient_email) recent.add(lower(log.recipient_email));
  }
  return recent;
}

export interface ReminderMailSection {
  abstractId: string;
  abstractNumber: number | null;
  title: string;
  kind: string;
  firstName?: string;
  copy?: boolean;
}

/** One concise reminder, with every still-unanswered abstract for that recipient. */
export function responseReminderEmail(sections: ReminderMailSection[]): { subject: string; body: string } {
  if (!sections.length) throw new Error("A reminder needs at least one abstract");
  const subject = sections.length === 1
    ? RESPONSE_REMINDER_SUBJECT
    : `AIinRT2027 reminder: ${sections.length} participation responses needed by 15 January`;
  const parts = sections.map((s) => {
    const heading = s.abstractNumber == null ? "Abstract" : `Abstract #${s.abstractNumber}`;
    const copy = s.copy ? "You receive this reminder as the submitter or presenting author; the first author also receives it.\n" : "";
    return `${copy}${heading}: "${clean(s.title)}"\nAccepted format: ${FORMAT_LABEL[s.kind] ?? clean(s.kind)}`;
  });
  const body = `Dear ${sections[0].firstName || "author"},\n\nOur records show that the attendance and publication response is still missing for ${sections.length === 1 ? "this accepted abstract" : "these accepted abstracts"}.\n\n${parts.join("\n\n")}\n\nPlease log in at ${RESPONSE_REMINDER_URL} by ${RESPONSE_REMINDER_DEADLINE} to confirm attendance and abstract-only CC BY 4.0 publication permission.\n\nFor a talk or physical poster, if nobody will present in Utrecht, the contribution becomes an online poster. Online-poster authors must also answer whether they expect to attend and use a discussion PC.\n\nThe submitting author or verified first author can submit the response. If you are the presenting author, please coordinate with them. If the response has already been submitted, no further action is needed.\n\nKind regards,\nThe AIinRT2027 Scientific Organizing Committee`;
  return { subject, body };
}
