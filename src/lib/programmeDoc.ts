import { AlignmentType, BorderStyle, Document, HeadingLevel, Packer, Paragraph, ShadingType, Table, TableCell, TableRow, TextRun, WidthType } from "docx";
import { programDays, type ProgramDay, type SessionChair } from "@/data/program";
import { siteConfig } from "@/data/siteConfig";
import { countTalks, retime, sessionForTopic, sessions, shiftedProgramme, type Slot } from "@/lib/proposeSchedule";
import { doiText, type DecisionLike, type PublicationLike } from "@/lib/provisional";
import { toList } from "@/lib/toList";
import { groupAffiliations } from "@/lib/authorAffiliations";

export type ProgrammeAuthor = {
  name: string; affiliation: string | null; is_presenting: boolean; author_order: number;
  is_substitute?: boolean | null; on_behalf_of_name?: string | null;
};
export type ProgrammeAbstract = {
  id: string; abstract_number: number | null; title: string; status: string; topic: string | null; avgScore: number | null;
  authors: ProgrammeAuthor[] | ProgrammeAuthor | null;
};
export type SavedSlot = { abstract_id: string; session_id: string; position: number };

/** Talks keep presenter-only lines; posters additionally carry their full ordered author list. */
export type ProgrammeEntry = { time: string | null; title: string; presenter: string; affiliation: string | null; doi: string; authors: ProgrammeAuthor[] };
export type ProgrammeRow =
  | { kind: "item"; time: string; label: string; detail?: string }
  | { kind: "keynote"; time: string; label: string; title: string; speaker: string; affiliation: string }
  | { kind: "session"; time: string; id: string; title: string; chairs: SessionChair[]; expert: { title: string; speaker: string; affiliation: string }; talks: ProgrammeEntry[] };
export type ProgrammeModel = {
  days: { label: string; date: string; rows: ProgrammeRow[] }[];
  posters: { session: string; items: ProgrammeEntry[] }[];
  online: { session: string; items: ProgrammeEntry[] }[];
  talkCount: number; posterCount: number; onlineCount: number;
};

function entry(a: ProgrammeAbstract, pubs: PublicationLike[], time: string | null, withAuthors = false): ProgrammeEntry {
  const all = [...toList<ProgrammeAuthor>(a.authors)].sort((x, y) => x.author_order - y.author_order);
  const listed = all.filter((x) => !x.is_substitute);
  const sub = all.find((x) => x.is_substitute);
  const own = listed.find((x) => x.is_presenting) ?? listed[0];
  const presenter = sub ? `${sub.name} on behalf of ${sub.on_behalf_of_name ?? own?.name ?? "the authors"}` : own?.name ?? "";
  return {
    time, title: a.title, presenter, affiliation: (sub ?? own)?.affiliation ?? null,
    doi: doiText(pubs, a.id), authors: withAuthors ? listed : [],
  };
}

/**
 * What the public programme would show with the current decisions: talks in their session with times,
 * physical and online posters listed separately per session. Rejected, undecided and withdrawn abstracts are left out, and
 * scores, reviewer names and author emails never enter the model.
 */
export function buildProgrammeModel(input: {
  abstracts: ProgrammeAbstract[]; decisions: DecisionLike[]; slots?: SavedSlot[]; publications?: PublicationLike[]; days?: ProgramDay[];
}): ProgrammeModel {
  const pubs = input.publications ?? [];
  const decisionOf = new Map(input.decisions.map((d) => [d.abstract_id, d.decision]));
  const live = input.abstracts.filter((a) => a.status !== "withdrawn");
  const byScore = (x: ProgrammeAbstract, y: ProgrammeAbstract) => (x.avgScore ?? -1) - (y.avgScore ?? -1);
  const orals = live.filter((a) => decisionOf.get(a.id) === "oral").sort(byScore);
  const saved = new Map((input.slots ?? []).map((s) => [s.abstract_id, s]));
  // Saved slots keep their order; talks without a slot follow, lowest score first (as "Propose schedule" does).
  const slots: Slot[] = retime(orals.map((a, i) => {
    const s = saved.get(a.id);
    return { abstractId: a.id, sessionId: s?.session_id ?? sessionForTopic(a.topic), kind: "oral" as const,
      position: s ? s.position : 1000 + i, startTime: null, endTime: null };
  }));
  const byId = new Map(live.map((a) => [a.id, a]));
  const talksOf = (sessionId: string) => slots.filter((s) => s.sessionId === sessionId).sort((a, b) => a.position - b.position)
    .map((s) => entry(byId.get(s.abstractId)!, pubs, s.startTime ? `${s.startTime}–${s.endTime}` : null));

  const days = shiftedProgramme(input.days ?? programDays, countTalks(slots)).map((d) => ({
    label: d.label, date: d.date,
    rows: d.rows.map((r): ProgrammeRow =>
      r.kind === "session" ? { kind: "session", time: r.time, id: r.id, title: r.title, chairs: r.chairs,
        expert: { title: r.talk.title, speaker: r.talk.speaker, affiliation: r.talk.affiliation }, talks: talksOf(r.id) }
      : r.kind === "keynote" ? { kind: "keynote", time: r.time, label: r.label, title: r.keynote.title, speaker: r.keynote.speaker, affiliation: r.keynote.affiliation }
      : { kind: "item", time: r.time, label: r.label, detail: r.location }),
  }));

  const byDecision = (decision: "poster" | "online") => sessions.map((s) => ({
    session: `${s.id} ${s.title}`,
    items: live.filter((a) => decisionOf.get(a.id) === decision && sessionForTopic(a.topic) === s.id)
      .sort((x, y) => x.title.localeCompare(y.title)).map((a) => entry(a, pubs, null, true)),
  })).filter((g) => g.items.length > 0);
  const posters = byDecision("poster");
  const online = byDecision("online");

  return {
    days, posters, online,
    talkCount: orals.length,
    posterCount: posters.reduce((n, g) => n + g.items.length, 0),
    onlineCount: online.reduce((n, g) => n + g.items.length, 0),
  };
}

// ---- Word rendering ----
const FONT = "Arial";
const BLUE = "003D7A";
const ORANGE = "C4580A";
const GREY = "5B6875";
const run = (text: string, o: { bold?: boolean; italics?: boolean; color?: string; size?: number } = {}) =>
  new TextRun({ text, font: FONT, size: o.size ?? 20, bold: o.bold, italics: o.italics, color: o.color });
const para = (children: TextRun[], o: { after?: number; before?: number; indent?: number; align?: (typeof AlignmentType)[keyof typeof AlignmentType] } = {}) =>
  new Paragraph({ children, alignment: o.align, spacing: { after: o.after ?? 60, before: o.before ?? 0 }, indent: o.indent ? { left: o.indent } : undefined });
const heading = (text: string, level: (typeof HeadingLevel)[keyof typeof HeadingLevel], color = BLUE) =>
  new Paragraph({ heading: level, spacing: { before: 240, after: 120 }, children: [new TextRun({ text, font: FONT, bold: true, color, size: level === HeadingLevel.HEADING_1 ? 32 : 24 })] });

const THIN = { style: BorderStyle.SINGLE, size: 4, color: "D7E0E8" };
const BORDERS = { top: THIN, bottom: THIN, left: THIN, right: THIN };
const COLS = [1700, 7326]; // A4 with 2.5 cm margins: 9026 DXA of content width
const cell = (children: Paragraph[], width: number, fill?: string) =>
  new TableCell({ children, width: { size: width, type: WidthType.DXA }, borders: BORDERS, margins: { top: 60, bottom: 60, left: 100, right: 100 },
    shading: fill ? { fill, type: ShadingType.CLEAR, color: "auto" } : undefined });

const entryParas = (e: ProgrammeEntry, withTime: boolean): Paragraph[] => {
  const title = para([...(withTime ? [run(`${e.time ?? "time to be set"}  `, { color: GREY, size: 18, bold: true })] : []), run(e.title, { bold: true })], { before: 80, after: 20 });
  if (withTime) return [title, para([run(e.presenter, { italics: true, color: GREY, size: 18 }), ...(e.affiliation ? [run(` — ${e.affiliation}`, { italics: true, color: GREY, size: 18 })] : []),
    run(`   DOI: ${e.doi}`, { color: GREY, size: 16 })], { after: 60 })];
  const g = groupAffiliations(e.authors);
  return [title,
    para(g.authors.flatMap((a, i) => [run(`${i ? ", " : ""}${a.name}`, { size: 18 }), ...(a.refs.length ? [run(` [${a.refs.join(",")}]`, { color: GREY, size: 14 })] : [])]), { after: 20 }),
    ...(g.affiliations.length ? [para(g.affiliations.flatMap((aff, i) => [run(`[${i + 1}] `, { color: GREY, size: 14 }), run(`${aff}   `, { color: GREY, size: 16 })]), { after: 20 })] : []),
    para([run(`DOI: ${e.doi}`, { color: GREY, size: 16 })], { after: 60 })];
};

export function renderProgrammeDocument(m: ProgrammeModel, exportedOn: string): Document {
  const children: (Paragraph | Table)[] = [
    para([run("AIinRT2027", { bold: true, size: 44, color: BLUE })], { after: 40 }),
    para([run("Provisional programme", { bold: true, size: 32 })], { after: 40 }),
    para([run(`${siteConfig.dates} · ${siteConfig.location}`, { color: GREY })], { after: 120 }),
    para([run("Provisional programme: confidential until decisions are sent.", { bold: true, color: ORANGE })], { after: 40 }),
    para([run(siteConfig.programmeDisclaimer, { bold: true, color: ORANGE, size: 18 })], { after: 60 }),
    para([run(`Exported on ${exportedOn}. ${m.talkCount} talks, ${m.posterCount} physical posters and ${m.onlineCount} online posters. DOIs are reserved numbers and become active only after release; archived files contain abstracts only.`, { color: GREY, size: 18 })], { after: 60 }),
    para([run("Publication timeline: consented abstract text and author PDFs appear after 15 January 2027; public DOI links become available after 2 April 2027.", { color: GREY, size: 18 })], { after: 200 }),
  ];
  for (const d of m.days) {
    children.push(heading(`${d.label} — ${d.date}`, HeadingLevel.HEADING_1));
    children.push(new Table({
      width: { size: COLS[0] + COLS[1], type: WidthType.DXA }, columnWidths: COLS,
      rows: d.rows.map((r) => new TableRow({ children: [
        cell([para([run(r.time, { size: 18, color: GREY, bold: r.kind === "session" })])], COLS[0], r.kind === "session" ? "EBF1F8" : undefined),
        cell(
          r.kind === "item" ? [para([run(r.label), ...(r.detail ? [run(` — ${r.detail}`, { color: GREY })] : [])])]
          : r.kind === "keynote" ? [para([run(`${r.label}: `, { bold: true, color: ORANGE }), run(r.title)], { after: 20 }), para([run(`${r.speaker} — ${r.affiliation}`, { italics: true, color: GREY, size: 18 })])]
          : [
              para([run(`${r.id}  ${r.title}`, { bold: true, color: BLUE, size: 22 })], { after: 40 }),
              para([
                run("Chairs: ", { bold: true, size: 18 }),
                ...r.chairs.flatMap((chair, index) => [
                  run(`${index ? "; " : ""}${chair.name}`, { bold: true, color: GREY, size: 18 }),
                  run(` — ${chair.affiliation}`, { color: GREY, size: 18 }),
                ]),
              ], { after: 60 }),
              para([run("Expert talk: ", { bold: true }), run(r.expert.title)], { after: 20 }),
              para([run(`${r.expert.speaker} — ${r.expert.affiliation}`, { italics: true, color: GREY, size: 18 })], { after: 60 }),
              ...(r.talks.length ? r.talks.flatMap((e) => entryParas(e, true)) : [para([run("Proffered papers to be announced.", { italics: true, color: GREY })])]),
            ],
          COLS[1], r.kind === "session" ? "EBF1F8" : undefined),
      ] })),
    }));
  }
  const posterSections = (groups: { session: string; items: ProgrammeEntry[] }[]) => {
    for (const g of groups) {
      children.push(heading(g.session, HeadingLevel.HEADING_2));
      g.items.forEach((e) => children.push(...entryParas(e, false)));
    }
  };
  if (m.posters.length) {
    children.push(heading("Physical posters", HeadingLevel.HEADING_1));
    children.push(para([run("Accepted for physical poster presentation. The provisional DOI archives the abstract only; poster files are collected separately.", { color: GREY })], { after: 120 }));
    posterSections(m.posters);
  }
  if (m.online.length) {
    children.push(heading("Online posters", HeadingLevel.HEADING_1));
    children.push(para([run("No physical poster space is required. PCs are available during breaks for attending authors who wish to discuss their work. DOI records archive abstracts only.", { color: GREY })], { after: 120 }));
    posterSections(m.online);
  }
  return new Document({
    creator: "AIinRT2027", title: "AIinRT2027 provisional programme",
    styles: { default: { document: { run: { font: FONT, size: 20 } } } },
    sections: [{ properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1440, right: 1440, bottom: 1440, left: 1440 } } }, children }],
  });
}

export const programmeDocBuffer = (m: ProgrammeModel, exportedOn: string) => Packer.toBuffer(renderProgrammeDocument(m, exportedOn));

/** Loads the current decisions, saved slots and reserved DOIs, and downloads the Word programme. */
export async function downloadProgrammeDoc() {
  const { supabase } = await import("@/integrations/supabase/client");
  const { DEMO_ABSTRACT_ID } = await import("@/lib/demoAbstract");
  const { totalAverage } = await import("@/lib/scoring");
  const [abs, dec, sl, pub] = await Promise.all([
    supabase.from("abstracts").select(`id, abstract_number, title, status, topic:topics!abstracts_topic_id_fkey(name),
      authors:abstract_authors(name, affiliation, is_presenting, author_order, is_substitute, on_behalf_of_name),
      assignments:review_assignments(status, reviews(score_technical, score_relevance, score_novelty, score_reproducibility, score_fit_session))`)
      .neq("id", DEMO_ABSTRACT_ID).neq("status", "withdrawn"),
    supabase.from("abstract_decisions").select("abstract_id, decision, confirmed_at, emailed_at"),
    supabase.from("schedule_slots").select("abstract_id, session_id, position"),
    supabase.from("abstract_publications").select("abstract_id, environment, doi, status"), // admin-only; empty for SOC
  ]);
  if (abs.error) throw abs.error;
  if (dec.error) throw dec.error;
  if (sl.error) throw sl.error;
  const abstracts: ProgrammeAbstract[] = (abs.data ?? []).map((a: any) => ({
    id: a.id, abstract_number: a.abstract_number, title: a.title, status: a.status, topic: a.topic?.name ?? null, authors: a.authors,
    avgScore: totalAverage(toList<any>(a.assignments).filter((x) => x.status !== "declined_coi").flatMap((x) => toList<any>(x.reviews))),
  }));
  const model = buildProgrammeModel({ abstracts, decisions: (dec.data ?? []) as DecisionLike[], slots: sl.data ?? [], publications: (pub.data ?? []) as PublicationLike[] });
  const stamp = new Date().toISOString().slice(0, 10);
  const blob = await Packer.toBlob(renderProgrammeDocument(model, stamp));
  const url = URL.createObjectURL(blob);
  const el = document.createElement("a");
  el.href = url;
  el.download = `AIinRT2027-provisional-programme-${stamp}.docx`;
  document.body.appendChild(el);
  el.click();
  el.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
  return model;
}
