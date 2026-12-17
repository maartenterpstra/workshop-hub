// Helpers for SOC decision emails: first author, submitter and presenting author each get the decision once.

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

/** Everyone who must receive the decision: first author, submitter account and presenting authors (lowercase, no duplicates). */
export function decisionRecipients(
  authors: { email?: string | null; author_order?: number | null; is_presenting?: boolean | null }[],
  submitterEmail?: string | null,
): string[] {
  const clean = (e?: string | null) => (e && VALID.test(e.trim()) ? e.trim().toLowerCase() : null);
  const list = [firstAuthorEmail(authors, submitterEmail), clean(submitterEmail), ...authors.filter((a) => a.is_presenting).map((a) => clean(a.email))];
  return [...new Set(list.filter((e): e is string => !!e))];
}

/** Recipients who have no successful decision email on record for this abstract. */
export function pendingRecipients(recipients: string[], alreadySent: Iterable<string>): string[] {
  const done = new Set([...alreadySent].map((e) => e.trim().toLowerCase()));
  return recipients.filter((e) => !done.has(e.trim().toLowerCase()));
}

export function firstAuthorName(authors: { name?: string | null; email?: string | null; author_order?: number | null }[]): string {
  const first = [...authors].filter((a) => a.email && VALID.test(a.email.trim()) && a.name?.trim())
    .sort((a, b) => (a.author_order ?? 1e9) - (b.author_order ?? 1e9))[0];
  return first?.name?.trim().replace(/[\r\n]+/g, " ").slice(0, 200) || "first author";
}

export const PHIRO_VSI_URL = "https://www.sciencedirect.com/special-issue/338195/development-and-clinical-implementation-of-artificial-intelligence-in-radiotherapy";
export const DECISION_RESPONSE_URL = "https://aiinrt.org/my-abstracts";
export const DECISION_RESPONSE_DEADLINE = "15 January 2027, 23:59 Amsterdam time";

export function acceptanceInstructions(kind: string): string {
  if (kind === "oral") return "Please confirm whether you or a co-author will attend, register and present this talk in Utrecht. If nobody can present in Utrecht, the contribution will become an online poster.";
  if (kind === "poster") return "Please confirm whether you or a co-author will attend, register and present this physical poster. If nobody can attend, the contribution will become an online poster and no physical poster space will be reserved.";
  return "No physical poster is required. PCs will be available during breaks for attending authors who wish to discuss their work. Please tell us whether you expect to attend and use a discussion PC; either answer keeps the online-poster format.";
}

export const ABSTRACT_CONSENT_REQUEST = `Publication permission: in the response form, confirm that all authors agree to publication of the abstract PDF, title and author names under Creative Commons Attribution 4.0 (CC BY 4.0), including archival on Zenodo with a DOI. This concerns the abstract only; poster files will be collected separately later.`;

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

const SESSIONS: Record<string, string> = {
  S1: "S1 Segmentation & Registration (Day 1, 1 April 2027)",
  S2: "S2 Reconstruction & Synthesis (Day 1, 1 April 2027)",
  S3: "S3 Foundation Models, Text, Explainability & Uncertainty (Day 1, 1 April 2027)",
  S4: "S4 Dose & Adaptive Workflows (Day 2, 2 April 2027)",
  S5: "S5 Clinical Predictions & Outcomes (Day 2, 2 April 2027)",
  S6: "S6 Implementation, QA & Ethics (Day 2, 2 April 2027)",
};

/** Complete text for one abstract section; mergeSections adds the salutation and signature. */
export function decisionEmail(kind: string, title: string, slot: any, note: string | null, feedback: any[] = [], scores?: ReturnType<typeof averageScores>, nomination?: { session: string; tied: boolean }) {
  const t = `"${title}"`;
  let subject = "", body = "";
  if (kind === "oral") {
    subject = `AIinRT2027: your abstract is accepted for an oral presentation`;
    body = `We are pleased to inform you that your abstract ${t} has been accepted for an ORAL presentation at AIinRT2027 (1–2 April 2027, Utrecht).\n\nSession: ${SESSIONS[slot?.session_id] ?? "to be confirmed"}\nTime: ${slot?.start_time ? `${slot.start_time}–${slot.end_time}` : "to be confirmed"}\nFormat: 9 minutes presentation + 3 minutes discussion.`;
  } else if (kind === "poster") {
    subject = `AIinRT2027: your abstract is accepted as a physical poster`;
    body = `We are pleased to inform you that your abstract ${t} has been accepted as a PHYSICAL POSTER at AIinRT2027 (1–2 April 2027, Utrecht).`;
  } else if (kind === "online") {
    subject = `AIinRT2027: your abstract is accepted as an online poster`;
    body = `We are pleased to inform you that your abstract ${t} has been accepted as an ONLINE POSTER in the AIinRT2027 abstract collection and abstract book. This is not a scheduled oral presentation or a physical poster.`;
  } else {
    subject = `AIinRT2027: decision on your abstract`;
    body = `Thank you for submitting your abstract ${t} to AIinRT2027. After careful peer review, the Scientific Organizing Committee regrets that it could not be included in the programme this year.\n\nWe would be delighted to welcome you at the workshop: https://aiinrt.org/registration`;
  }
  if (["oral", "poster", "online"].includes(kind)) {
    body += `\n\nAttendance: ${acceptanceInstructions(kind)}\n\nPlease log in at ${DECISION_RESPONSE_URL} by ${DECISION_RESPONSE_DEADLINE} to confirm attendance and publication permission. We need both answers to finalise the programme and archive your abstract with a DOI.\n\n${ABSTRACT_CONSENT_REQUEST}\n\nphiRO virtual special issue: authors of accepted work are invited to submit to “Development and Clinical Implementation of Artificial Intelligence in Radiotherapy”: ${PHIRO_VSI_URL}\n\nRegistration: https://aiinrt.org/registration`;
  }
  if (kind === "oral" && nomination) {
    body += `\n\nOutstanding Presentation Award: This abstract is the ${nomination.tied ? "joint highest-scoring" : "highest-scoring"} accepted talk in ${nomination.session} and is therefore eligible for the Outstanding Presentation Award.${nomination.tied ? " All talks tied for the highest score in this session are eligible." : ""} The audience will vote during the two workshop days (1–2 April 2027). This nomination concerns eligibility for the audience vote, not the final award result.`;
  }
  if (note?.trim()) body += `\n\nNote from the committee:\n${note.trim()}`;
  if (scores && scores.per.length) {
    body += `\n\nAverage reviewer scores (1–5, ${scores.reviewers} reviewer${scores.reviewers === 1 ? "" : "s"}):`;
    for (const p of scores.per) body += `\n- ${p.label}: ${p.avg.toFixed(1)}`;
    if (scores.overall !== null) body += `\nOverall average: ${scores.overall.toFixed(1)}`;
  }
  if (feedback.length) {
    body += `\n\nReviewer feedback (anonymous):`;
    feedback.forEach((f, i) => {
      body += `\n\nReviewer ${i + 1}`;
      const structured = [f.feedback_value, f.feedback_improve, f.feedback_tips].some((v) => typeof v === "string" && v.trim());
      if (structured) {
        if (f.feedback_value?.trim()) body += `\n- Where is the value? ${f.feedback_value.trim()}`;
        if (f.feedback_improve?.trim()) body += `\n- What could be done better? ${f.feedback_improve.trim()}`;
        if (f.feedback_tips?.trim()) body += `\n- Tips: ${f.feedback_tips.trim()}`;
      } else if (f.comments_for_authors?.trim()) body += `\n- Comments: ${f.comments_for_authors.trim()}`;
    });
    body += `\n\nYou can also read this feedback at ${DECISION_RESPONSE_URL}.`;
  }
  return { subject, body };
}

export interface MailSection { abstractId: string; kind: string; subject: string; body: string; firstName?: string; copy?: boolean | "self" }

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
  const salutation = `Dear ${sections[0]?.firstName || "first author"},`;
  const COPY = "You receive this decision as the submitter or presenting author of this abstract. The same message was sent to the first author.\n\n";
  const SELF = "This is a copy for the address of your account. The same message was sent to the address listed on the abstract.\n\n";
  const text = (s: MailSection) => (s.copy === "self" ? SELF : s.copy ? COPY : "") + s.body;
  if (sections.length === 1) return { subject: sections[0].subject, body: `${salutation}\n\n${text(sections[0])}${sign}` };
  const accepted = sections.some((s) => s.kind === "oral" || s.kind === "poster" || s.kind === "online");
  const subject = `AIinRT2027: decisions on your ${sections.length} abstracts${accepted ? " (including an acceptance)" : ""}`;
  const parts = sections.map((s, i) => `=== Abstract ${i + 1} of ${sections.length} ===\n\n${text(s)}`);
  const intro = sections.some((s) => s.copy)
    ? `This email covers ${sections.length} abstracts submitted to AIinRT2027 that you submitted, present or first-authored.`
    : `You are the first author of ${sections.length} abstracts submitted to AIinRT2027.`;
  return { subject, body: `${salutation}\n\n${intro} The decisions and anonymous reviewer feedback for each are below.\n\n${parts.join("\n\n")}${sign}` };
}
