import { toList } from "@/lib/toList";
import { formatAbstractNumber } from "@/lib/abstractNumber";
import { DEMO_ABSTRACT_ID } from "@/lib/demoAbstract";
import ExcelJS from "exceljs";
import { supabase } from "@/integrations/supabase/client";
import { todayStamp } from "@/lib/csv";
import { SCORE_CRITERIA, SCORE_WEIGHTS, reviewAverage, weightedReviewAverage } from "@/lib/scoring";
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
  // DOI drafts are admin-only; SOC members simply get an empty DOI column.
  const { data: publications } = await supabase.from("abstract_publications").select("abstract_id, environment, doi, status");
  const abstracts = (data ?? []) as any[];
  const wb = buildAbstractsWorkbook(abstracts, disclosures ?? [], (decisions ?? []) as DecisionLike[], (publications ?? []) as PublicationLike[]);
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
export function buildAbstractsWorkbook(data: any[], disclosures: any[] = [], decisions: DecisionLike[] = [], publications: PublicationLike[] = []) {
  const decisionOf = new Map(decisions.map((d) => [d.abstract_id, d]));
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
  rev.addRow(["Abstract ID", "Session", "Title", "Review #", ...crit.map((c) => c[1]), "Review average", "Weighted average", "Recommendation", "Where is the value?", "What could be done better?", "Tips", "Comments for chairs", "Submitted at"]);
  const firstScoreCol = 5;
  const avgCol = firstScoreCol + crit.length;
  for (const a of abstracts) {
    const reviews = reviewsOf(a);
    if (!reviews.length) continue;
    const label = `${formatAbstractNumber(a.abstract_number)} · ${a.title}`;
    reviews.forEach((r: any, i: number) => {
      rev.addRow([a.id, a.topic?.name ?? "", label, i + 1, ...crit.map(([k]) => r[k] ?? null), reviewAverage(r), weightedReviewAverage(r), r.recommendation ?? "", r.feedback_value ?? r.comments_for_authors ?? "", r.feedback_improve ?? "", r.feedback_tips ?? "", r.comments_for_soc ?? "", r.submitted_at ?? ""]);
    });
    const s = summarizeReviews(reviews);
    const row = rev.addRow([a.id, a.topic?.name ?? "", label, "Average", ...s.criteria, s.total, s.weighted]);
    row.font = { bold: true };
    for (let c = firstScoreCol; c <= avgCol + 1; c++) row.getCell(c).numFmt = SCORE_FMT;
  }

  // Abstracts sheet: stored values (not formulas) so averages show in every viewer.
  sum.addRow(["Session", "Second session", "Title", "First author", "Presenting author", "Author emails", "Status", "Reviews", ...crit.map((c) => `Avg ${c[1]}`), "Total average", "Weighted average", "Provisional decision", "Decision status", "Note to authors", "Provisional DOI"]);
  const firstAvg = 9;
  for (const a of abstracts) {
    const authors = [...toList<any>(a.authors)].sort((x: any, y: any) => x.author_order - y.author_order);
    const presenting = authors.find((x: any) => x.is_presenting)?.name ?? "";
    const emails = authors.map((x: any) => x.email).filter(Boolean).join("; ");
    const s = summarizeReviews(reviewsOf(a));
    const dec = decisionOf.get(a.id);
    const doi = provisionalDoi(publications, a.id);
    const row = sum.addRow([a.topic?.name ?? "", a.second_topic?.name ?? "", `${formatAbstractNumber(a.abstract_number)} · ${a.title}`, authors[0]?.name ?? "", presenting, emails, a.status.replace(/_/g, " "), s.reviews, ...s.criteria, s.total, s.weighted, decisionLabel(dec), decisionStatus(dec), dec?.note ?? "", doi.doi ? (doi.test ? `${doi.doi} (test DOI)` : doi.doi) : ""]);
    for (let c = firstAvg; c <= firstAvg + crit.length + 1; c++) row.getCell(c).numFmt = SCORE_FMT;
    row.getCell(firstAvg + crit.length).font = { bold: true };
    row.getCell(firstAvg + crit.length + 1).font = { bold: true };
  }

  // Session averages sheet.
  ses.addRow(["Session", "Abstracts", "Reviews", ...crit.map((c) => `Avg ${c[1]}`), "Total average", "Weighted average", "Talks", "Online", "Rejected", "Undecided"]);
  const tally = (session: string, kind: string | null) => abstracts.filter((a) => (a.topic?.name ?? "No session") === session && (decisionOf.get(a.id)?.decision ?? null) === kind).length;
  for (const s of summarizeSessions(abstracts.map((a) => ({ session: a.topic?.name ?? "No session", reviews: reviewsOf(a) })))) {
    const row = ses.addRow([s.session, s.abstracts, s.reviews, ...s.criteria, s.total, s.weighted, tally(s.session, "oral"), tally(s.session, "online"), tally(s.session, "reject"), tally(s.session, null)]);
    for (let c = 4; c <= 4 + crit.length + 1; c++) row.getCell(c).numFmt = SCORE_FMT;
    row.getCell(4 + crit.length).font = { bold: true };
    row.getCell(5 + crit.length).font = { bold: true };
  }

  [18, 18, 50, 22, 22, 40, 16, 9, 14, 14, 14, 16, 14, 14, 20].forEach((w, i) => (sum.getColumn(i + 1).width = w));
  [38, 18, 50, 12, 11, 11, 11, 14, 11, 14, 20, 16, 50, 50, 50, 50, 24].forEach((w, i) => (rev.getColumn(i + 1).width = w));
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

  const weightsNote = crit.map(([key, label]) => `${label}: ${SCORE_WEIGHTS[key]}`).join("; ");
  const weightSum = crit.reduce((sum, [key]) => sum + SCORE_WEIGHTS[key], 0);
  const explanation = `${weightsNote}. Per-review weighted average = sum(score × weight) / sum of included weights (${weightSum.toFixed(1)} for all five scores). Missing/non-numeric scores are excluded and remaining weights are renormalized. Abstract and session weighted averages are the mean of reviewers' weighted averages; each reviewer counts equally. Plain averages are unchanged.`;
  for (const [sheet, column] of [[sum, firstAvg + crit.length + 1], [rev, avgCol + 1], [ses, 5 + crit.length]] as const) {
    sheet.getCell(1, column).note = explanation;
    sheet.getColumn(column).width = 20;
    sheet.getColumn(column).numFmt = SCORE_FMT;
  }
  // Decision columns sit after the weighted average, so the score columns keep their place.
  const decCol = firstAvg + crit.length + 2;
  [20, 16, 40, 30].forEach((w, i) => { sum.getColumn(decCol + i).width = w; sum.getColumn(decCol + i).numFmt = "@"; });
  [8, 8, 9, 10].forEach((w, i) => { ses.getColumn(6 + crit.length + i).width = w; ses.getColumn(6 + crit.length + i).numFmt = "0"; });
  const decisionNote = "Decisions are provisional until confirmed by an admin (status Draft), and final for authors only once emailed. A provisional DOI is a number reserved on Zenodo; it does not resolve until the abstract is released with the authors' permission.";
  sum.getCell(1, decCol).note = decisionNote;
  const notes = wb.addWorksheet("Notes");
  notes.addRow(["Category", "Weight used", "Normalized share (all five scores present)"]);
  for (const [key, label] of crit) {
    const row = notes.addRow([label, SCORE_WEIGHTS[key], SCORE_WEIGHTS[key] / weightSum]);
    row.getCell(2).numFmt = "0.0";
    row.getCell(3).numFmt = "0.00%";
  }
  notes.addRow(["Total weight", weightSum, 1]);
  notes.getCell(7, 2).numFmt = "0.0";
  notes.getCell(7, 3).numFmt = "0.00%";
  notes.addRow([]);
  notes.addRow(["Calculation", explanation]);
  notes.addRow(["Decisions", decisionNote]);
  notes.getCell(10, 2).alignment = { wrapText: true, vertical: "top" };
  notes.getRow(10).height = 60;
  notes.getColumn(1).width = 24;
  notes.getColumn(2).width = 80;
  notes.getColumn(3).width = 42;
  notes.getCell(9, 2).alignment = { wrapText: true, vertical: "top" };
  notes.getRow(9).height = 120;
  styleHeader(notes);
  return wb;
}
