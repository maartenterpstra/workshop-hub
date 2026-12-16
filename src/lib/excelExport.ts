import { toList } from "@/lib/toList";
import { formatAbstractNumber } from "@/lib/abstractNumber";
import { DEMO_ABSTRACT_ID } from "@/lib/demoAbstract";
import ExcelJS from "exceljs";
import { supabase } from "@/integrations/supabase/client";
import { todayStamp } from "@/lib/csv";
import { SCORE_CRITERIA, reviewAverage } from "@/lib/scoring";
import { summarizeReviews, summarizeSessions } from "@/lib/scoreSummary";
import { decisionLabel, decisionStatus, provisionalDoi, type DecisionLike, type PublicationLike } from "@/lib/provisional";

const crit = SCORE_CRITERIA;
const SCORE_FMT = "0.00";

const styleHeader = (ws: ExcelJS.Worksheet) => {
  ws.getRow(1).font = { bold: true, name: "Arial" };
  ws.views = [{ state: "frozen", ySplit: 1 }];
  ws.eachRow((r) => r.eachCell((c) => { c.font = { ...(c.font ?? {}), name: "Arial" }; }));
};

export async function exportAbstractsExcel() {
  const { data, error } = await supabase.from("abstracts").select(
    `id, abstract_number, title, status, topic:topics!abstracts_topic_id_fkey(name), second_topic:topics!abstracts_second_topic_id_fkey(name),
     authors:abstract_authors(name, email, is_presenting, author_order),
     assignments:review_assignments(id, status, reviews(id, score_technical, score_relevance, score_novelty, score_reproducibility, score_fit_session, recommendation, feedback_value, feedback_improve, feedback_tips, comments_for_authors, comments_for_soc, submitted_at))`,
  ).neq("id", DEMO_ABSTRACT_ID).neq("status", "withdrawn");
  if (error) throw error;
  const { data: disclosures, error: disclosureError } = await supabase.from("abstract_disclosures").select("*");
  if (disclosureError) throw disclosureError;
  const { data: decisions, error: decisionError } = await supabase.from("abstract_decisions").select("abstract_id, decision, note, confirmed_at, emailed_at");
  if (decisionError) throw decisionError;
  const { data: responses, error: responseError } = await supabase.from("abstract_decision_responses").select("abstract_id, attendance, publication_consent, original_decision, responded_at");
  if (responseError) throw responseError;
  // DOI drafts are admin-only; SOC members simply get an empty DOI column.
  const { data: publications } = await supabase.from("abstract_publications").select("abstract_id, environment, doi, status");
  const abstracts = (data ?? []) as any[];
  const wb = buildAbstractsWorkbook(abstracts, disclosures ?? [], (decisions ?? []) as DecisionLike[], (publications ?? []) as PublicationLike[], responses ?? []);
  const buf = await wb.xlsx.writeBuffer();
  const blob = new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  const url = URL.createObjectURL(blob);
  const el = document.createElement("a");
  el.href = url;
  el.download = `aiinrt2027-abstracts-scores-${todayStamp()}.xlsx`;
  document.body.appendChild(el);
  el.click();
  el.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
  return abstracts.length;
}

/** Pure workbook generation, also used to verify stored scores and explanatory notes. */
export function buildAbstractsWorkbook(data: any[], disclosures: any[] = [], decisions: DecisionLike[] = [], publications: PublicationLike[] = [], responses: any[] = []) {
  const decisionOf = new Map(decisions.map((d) => [d.abstract_id, d]));
  const responseOf = new Map(responses.map((r) => [r.abstract_id, r]));
  const abstracts = [...data].filter((a) => a.id !== DEMO_ABSTRACT_ID && a.status !== "withdrawn").sort((a, b) =>
    (a.topic?.name ?? "").localeCompare(b.topic?.name ?? "") || a.title.localeCompare(b.title),
  );
  const reviewsOf = (a: any) => toList<any>(a.assignments)
    .filter((x: any) => x.status !== "declined_coi")
    .flatMap((x: any) => toList<any>(x.reviews));

  const wb = new ExcelJS.Workbook();
  const sum = wb.addWorksheet("Abstracts");
  const rev = wb.addWorksheet("Reviews");
  const ses = wb.addWorksheet("Session averages");

  // Reviews sheet: one row per review, then a bold average row per abstract.
  rev.addRow(["Abstract ID", "Session", "Title", "Review #", ...crit.map((c) => c[1]), "Review average", "Recommendation", "Where is the value?", "What could be done better?", "Tips", "Comments for chairs", "Submitted at"]);
  const firstScoreCol = 5;
  const avgCol = firstScoreCol + crit.length;
  for (const a of abstracts) {
    const reviews = reviewsOf(a);
    if (!reviews.length) continue;
    const label = `${formatAbstractNumber(a.abstract_number)} · ${a.title}`;
    reviews.forEach((r: any, i: number) => {
      rev.addRow([a.id, a.topic?.name ?? "", label, i + 1, ...crit.map(([k]) => r[k] ?? null), reviewAverage(r), r.recommendation ?? "", r.feedback_value ?? r.comments_for_authors ?? "", r.feedback_improve ?? "", r.feedback_tips ?? "", r.comments_for_soc ?? "", r.submitted_at ?? ""]);
    });
    const s = summarizeReviews(reviews);
    const row = rev.addRow([a.id, a.topic?.name ?? "", label, "Average", ...s.criteria, s.total]);
    row.font = { bold: true };
    for (let c = firstScoreCol; c <= avgCol; c++) row.getCell(c).numFmt = SCORE_FMT;
  }

  // Abstracts sheet: stored values (not formulas) so averages show in every viewer.
  sum.addRow(["Session", "Second session", "Title", "First author", "Presenting author", "Author emails", "Status", "Reviews", ...crit.map((c) => `Avg ${c[1]}`), "Total average", "Provisional decision", "Decision status", "Note to authors", "Provisional DOI", "Attendance", "Publication permission", "Original accepted format", "Response saved at"]);
  const firstAvg = 9;
  for (const a of abstracts) {
    const authors = [...toList<any>(a.authors)].sort((x: any, y: any) => x.author_order - y.author_order);
    const presenting = authors.find((x: any) => x.is_presenting)?.name ?? "";
    const emails = authors.map((x: any) => x.email).filter(Boolean).join("; ");
    const s = summarizeReviews(reviewsOf(a));
    const dec = decisionOf.get(a.id);
    const doi = provisionalDoi(publications, a.id);
    const response: any = responseOf.get(a.id);
    const row = sum.addRow([a.topic?.name ?? "", a.second_topic?.name ?? "", `${formatAbstractNumber(a.abstract_number)} · ${a.title}`, authors[0]?.name ?? "", presenting, emails, a.status.replace(/_/g, " "), s.reviews, ...s.criteria, s.total, decisionLabel(dec), decisionStatus(dec), dec?.note ?? "", doi.doi ? (doi.test ? `${doi.doi} (test DOI)` : doi.doi) : "", response ? (response.attendance === "attending" ? "Attending" : "Not attending") : "No response", response ? (response.publication_consent ? "CC BY 4.0 permitted" : "Not permitted") : "Pending", response ? decisionLabel({ abstract_id: a.id, decision: response.original_decision }) : "", response?.responded_at ?? ""]);
    for (let c = firstAvg; c <= firstAvg + crit.length; c++) row.getCell(c).numFmt = SCORE_FMT;
    row.getCell(firstAvg + crit.length).font = { bold: true };
  }

  // Session averages sheet.
  ses.addRow(["Session", "Abstracts", "Reviews", ...crit.map((c) => `Avg ${c[1]}`), "Total average", "Talks", "Physical posters", "Online posters", "Rejected", "Undecided"]);
  const tally = (session: string, kind: string | null) => abstracts.filter((a) => (a.topic?.name ?? "No session") === session && (decisionOf.get(a.id)?.decision ?? null) === kind).length;
  for (const s of summarizeSessions(abstracts.map((a) => ({ session: a.topic?.name ?? "No session", reviews: reviewsOf(a) })))) {
    const row = ses.addRow([s.session, s.abstracts, s.reviews, ...s.criteria, s.total, tally(s.session, "oral"), tally(s.session, "poster"), tally(s.session, "online"), tally(s.session, "reject"), tally(s.session, null)]);
    for (let c = 4; c <= 4 + crit.length; c++) row.getCell(c).numFmt = SCORE_FMT;
    row.getCell(4 + crit.length).font = { bold: true };
  }

  [18, 18, 50, 22, 22, 40, 16, 9, 14, 14, 14, 16, 14, 14].forEach((w, i) => (sum.getColumn(i + 1).width = w));
  [38, 18, 50, 12, 11, 11, 11, 14, 11, 14, 16, 50, 50, 50, 50, 24].forEach((w, i) => (rev.getColumn(i + 1).width = w));
  rev.getColumn(avgCol).numFmt = SCORE_FMT;
  [40, 11, 10, 14, 14, 14, 16, 14, 14].forEach((w, i) => (ses.getColumn(i + 1).width = w));
  const disc = wb.addWorksheet("Disclosures");
  disc.addRow(["Session", "Title", "Submitted elsewhere", "Where", "Status elsewhere", "Funding / COI", "AI use"]);
  const dMap = new Map(disclosures.map((d: any) => [d.abstract_id, d]));
  for (const a of abstracts) {
    const d: any = dMap.get(a.id);
    disc.addRow([a.topic?.name ?? "", `${formatAbstractNumber(a.abstract_number)} · ${a.title}`, d ? (d.prior_submission ? "Yes" : "No") : "", d?.prior_venue ?? "", d?.prior_status ?? "", d?.funding_coi ?? "", d?.ai_use ?? ""]);
  }
  [18, 50, 12, 30, 30, 40, 40].forEach((w, i) => (disc.getColumn(i + 1).width = w));
  styleHeader(sum);
  styleHeader(rev);
  styleHeader(disc);
  styleHeader(ses);

  const explanation = "All five categories (Technical, Relevance, Novelty, Reproducibility and Session fit) count equally: 20% each for a complete review. Per-review average = sum of available numeric scores / number of available scores. Missing/non-numeric scores are excluded, not treated as zero. Abstract and session total averages are the mean of reviewers' averages; each reviewer counts equally.";
  for (const [sheet, column] of [[sum, firstAvg + crit.length], [rev, avgCol], [ses, 4 + crit.length]] as const) {
    sheet.getCell(1, column).note = explanation;
    sheet.getColumn(column).width = 20;
    sheet.getColumn(column).numFmt = SCORE_FMT;
  }
  // Decision columns follow the ordinary total average.
  const decCol = firstAvg + crit.length + 1;
  [20, 16, 40, 30].forEach((w, i) => { sum.getColumn(decCol + i).width = w; sum.getColumn(decCol + i).numFmt = "@"; });
  [8, 14, 14, 9, 10].forEach((w, i) => { ses.getColumn(5 + crit.length + i).width = w; ses.getColumn(5 + crit.length + i).numFmt = "0"; });
  [decCol + 4, decCol + 5, decCol + 6, decCol + 7].forEach((column, i) => { sum.getColumn(column).width = [20, 24, 22, 24][i]; });
  const decisionNote = "Outcomes are Talk, Physical poster, Online poster or Rejected. Both poster thresholds are inclusive and apply only to non-talks. Decisions are provisional until confirmed by an admin (status Draft), and final for authors only once emailed. Authors respond with attendance and abstract-only CC BY 4.0 permission by 15 January 2027. If nobody attends, a talk or physical poster becomes an online poster; Original accepted format preserves the first outcome. A provisional DOI is a number reserved on Zenodo and archives the abstract only after release with author permission.";
  sum.getCell(1, decCol).note = decisionNote;
  const notes = wb.addWorksheet("Notes");
  notes.addRow(["Topic", "Explanation"]);
  notes.addRow(["Calculation", explanation]);
  notes.addRow(["Decisions", decisionNote]);
  notes.getColumn(1).width = 24;
  notes.getColumn(2).width = 100;
  for (const rowNumber of [2, 3]) {
    notes.getCell(rowNumber, 2).alignment = { wrapText: true, vertical: "top" };
    notes.getRow(rowNumber).height = rowNumber === 2 ? 90 : 120;
  }
  styleHeader(notes);
  return wb;
}
