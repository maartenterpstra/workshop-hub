import { describe, expect, test } from "bun:test";
import { groupByRecipient } from "../supabase/functions/_shared/decisionMail";
import { remainingBudget } from "../supabase/functions/_shared/emailBudget";
import {
  RESPONSE_REMINDER_KIND,
  RESPONSE_REMINDER_SUBJECT,
  recentReminderRecipients,
  responseReminderEmail,
  unansweredReminderTargets,
  type ReminderCandidate,
} from "../supabase/functions/_shared/decisionReminder";

const authors = [
  { name: "First Author", email: "First@example.org", author_order: 1, is_presenting: false },
  { name: "Presenter", email: "presenter@example.org", author_order: 2, is_presenting: true },
];

function candidate(patch: Partial<ReminderCandidate> = {}): ReminderCandidate {
  return {
    id: "a1",
    abstractNumber: 12,
    title: "A accepted abstract",
    kind: "oral",
    authors,
    submitterEmail: "submitter@example.org",
    submitterName: "Submitter",
    confirmed: true,
    emailed: true,
    withdrawn: false,
    response: null,
    ...patch,
  };
}

describe("participation reminder selection", () => {
  test("only confirmed, emailed, accepted and unanswered abstracts are selected", () => {
    const rows = [
      candidate(),
      candidate({ id: "answered", response: { attendance: "attending" } }),
      candidate({ id: "not-attending", response: { attendance: "not_attending" } }),
      candidate({ id: "rejected", kind: "reject" }),
      candidate({ id: "withdrawn", withdrawn: true }),
      candidate({ id: "unemailed", emailed: false }),
      candidate({ id: "unconfirmed", confirmed: false }),
    ];
    const targets = unansweredReminderTargets(rows);
    expect([...new Set(targets.map((t) => t.abstractId))]).toEqual(["a1"]);
    expect(targets.map((t) => t.to)).toEqual(["first@example.org", "submitter@example.org", "presenter@example.org"]);
  });

  test("one person in several roles is included once and presenter copies are marked", () => {
    const targets = unansweredReminderTargets([candidate({ authors: [{ name: "Rita", email: "Rita@example.org", author_order: 1, is_presenting: true }], submitterEmail: "rita@example.org" })]);
    expect(targets).toHaveLength(1);
    expect(targets[0].copy).toBe(false);
    expect(unansweredReminderTargets([candidate()]).find((t) => t.to === "presenter@example.org")?.copy).toBe(true);
  });

  test("targets merge into one email per recipient across unanswered abstracts", () => {
    const targets = unansweredReminderTargets([
      candidate(),
      candidate({ id: "a2", abstractNumber: 13, title: "Second abstract" }),
    ]);
    const grouped = groupByRecipient(targets);
    expect(grouped).toHaveLength(3);
    expect(grouped.find((g) => g.to === "first@example.org")?.items.map((i) => i.abstractNumber)).toEqual([12, 13]);
  });
});

describe("participation reminder email allowance", () => {
  test("reminders use the shared bulk allowance and leave the confirmation reserve untouched", () => {
    expect(remainingBudget(0, "bulk")).toBe(85);
    expect(remainingBudget(85, "bulk")).toBe(0);
    expect(remainingBudget(85, "confirmation")).toBe(15);
  });
});

describe("participation reminder duplicate protection", () => {
  test("only successful reminders in the last 24 hours suppress a recipient", () => {
    const now = Date.parse("2026-12-26T12:00:00Z");
    const logs = [
      { recipient_email: "A@example.org", sent_at: "2026-12-25T13:00:00Z", status: "sent", kind: RESPONSE_REMINDER_KIND },
      { recipient_email: "old@example.org", sent_at: "2026-12-24T11:00:00Z", status: "sent", kind: RESPONSE_REMINDER_KIND },
      { recipient_email: "failed@example.org", sent_at: "2026-12-26T11:00:00Z", status: "failed", kind: RESPONSE_REMINDER_KIND },
      { recipient_email: "decision@example.org", sent_at: "2026-12-26T11:00:00Z", status: "sent", kind: "decision" },
    ];
    expect([...recentReminderRecipients(logs, now)]).toEqual(["a@example.org"]);
  });
});

describe("participation reminder message", () => {
  test("a single reminder has the deadline, response link and abstract-only consent", () => {
    const mail = responseReminderEmail([{ abstractId: "a1", abstractNumber: 12, title: "A accepted abstract", kind: "oral", firstName: "First Author" }]);
    expect(mail.subject).toBe(RESPONSE_REMINDER_SUBJECT);
    expect(mail.body).toContain("Dear First Author,");
    expect(mail.body).toContain("Abstract #12");
    expect(mail.body).toContain("15 January 2027, 23:59 Amsterdam time");
    expect(mail.body).toContain("https://aiinrt.org/my-abstracts");
    expect(mail.body).toContain("abstract-only CC BY 4.0");
    expect(mail.body).toContain("becomes an online poster");
    expect(mail.body).not.toContain("Overall average");
    expect(mail.body).not.toContain("DOI");
  });

  test("a merged reminder lists every abstract and explains presenter copies", () => {
    const mail = responseReminderEmail([
      { abstractId: "a1", abstractNumber: 12, title: "First title", kind: "oral", firstName: "Presenter", copy: true },
      { abstractId: "a2", abstractNumber: 13, title: "Second title", kind: "online", copy: true },
    ]);
    expect(mail.subject).toContain("2 participation responses");
    expect(mail.body).toContain("First title");
    expect(mail.body).toContain("Second title");
    expect(mail.body).toContain("submitter or presenting author");
    expect(mail.body).toContain("submitting author or verified first author");
    expect(mail.body).toContain("discussion PC");
  });
});
