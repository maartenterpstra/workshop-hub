import { toList } from "@/lib/toList";
import SocSessionSummary from "@/components/SocSessionSummary";
import { DEMO_ABSTRACT_ID } from "@/lib/demoAbstract";
import { useEffect, useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Download, FileText, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { exportAbstractsExcel } from "@/lib/excelExport";
import AbstractFigures from "@/components/AbstractFigures";
import SocScoreTable from "@/components/SocScoreTable";
import PdfViewerDialog from "@/components/PdfViewerDialog";
import { formatAbstractNumber, pdfVersionFromPath } from "@/lib/abstractNumber";
import { reviewAverage, totalAverage } from "@/lib/scoring";
import SocDecisionsWorkflow from "@/components/SocDecisionsWorkflow";
import SocEmailPanel from "@/components/SocEmailPanel";
import ReassignmentHistory from "@/components/ReassignmentHistory";
import { supabase } from "@/integrations/supabase/client";

interface ReviewRow {
  id: string;
  score_technical: number | null;
  score_relevance: number | null;
  score_novelty: number | null;
  score_reproducibility: number | null;
  score_fit_session: number | null;
  recommendation: string | null;
  comments_for_authors: string | null;
  comments_for_soc: string | null;
  assignment: { reviewer_id: string };
}

interface AbstractRow {
  id: string;
  title: string;
  status: string;
  file_path: string | null;
  abstract_number: number | null;
  pdf_anon_checked_at: string | null;
  figure_paths: string[] | null;
  background: string | null;
  methods: string | null;
  results: string | null;
  conclusion: string | null;
  topic: { name: string } | null;
  second_topic: { name: string } | null;
  authors: { name: string; affiliation: string | null; email: string | null; is_presenting: boolean; author_order: number }[];
  reviews: ReviewRow[];
  fileUrl?: string;
  avgScore: number | null;
  firstAuthor: string;
}

type SortKey = "firstAuthor" | "title" | "avgScore";

const scoreKeys = ["score_technical", "score_relevance", "score_novelty", "score_reproducibility", "score_fit_session"] as const;

const Soc = () => {
  const [rows, setRows] = useState<AbstractRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [sortKey, setSortKey] = useState<SortKey>("avgScore");
  const [asc, setAsc] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [pdf, setPdf] = useState<{ path: string; title: string; number?: string } | null>(null);
  const doExport = async () => {
    setExporting(true);
    try { const n = await exportAbstractsExcel(); toast.success(`Exported ${n} abstracts.`); }
    catch (e: any) { toast.error(e.message ?? "Export failed."); }
    finally { setExporting(false); }
  };

  const [docBusy, setDocBusy] = useState(false);
  const doProgramme = async () => {
    setDocBusy(true);
    try {
      const { downloadProgrammeDoc } = await import("@/lib/programmeDoc");
      const m = await downloadProgrammeDoc();
      toast.success(`Programme downloaded: ${m.talkCount} talks, ${m.posterCount} physical posters, ${m.onlineCount} online posters.`);
    } catch (e: any) { toast.error(e.message ?? "Could not create the programme."); }
    finally { setDocBusy(false); }
  };

  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError(null);
    (async () => {
     try {
      const { data, error } = await supabase
        .from("abstracts")
        .select(`
          id, abstract_number, pdf_anon_checked_at, title, status, file_path, figure_paths, background, methods, results, conclusion,
          topic:topics!abstracts_topic_id_fkey(name),
          second_topic:topics!abstracts_second_topic_id_fkey(name),
          authors:abstract_authors(name, affiliation, email, is_presenting, author_order),
          assignments:review_assignments(id, reviewer_id, reviews(id, score_technical, score_relevance, score_novelty, score_reproducibility, score_fit_session, recommendation, comments_for_authors, comments_for_soc))
        `).neq("id", DEMO_ABSTRACT_ID);
      if (error) throw error;

      const enriched: AbstractRow[] = await Promise.all(
        (data ?? []).map(async (a: any) => {
          const reviews: ReviewRow[] = (a.assignments ?? []).flatMap((asn: any) =>
            toList<any>(asn.reviews).map((r: any) => ({ ...r, assignment: { reviewer_id: asn.reviewer_id } }))
          );
          const avg = totalAverage(reviews as any);

          const sortedAuthors = [...(a.authors ?? [])].sort((x, y) => x.author_order - y.author_order);
          const firstAuthor = sortedAuthors[0]?.name ?? "";

          let fileUrl: string | undefined;
          if (a.file_path && a.status !== "withdrawn") {
            fileUrl = a.file_path;
          }

          return {
            id: a.id,
            title: a.title,
            abstract_number: a.abstract_number,
            pdf_anon_checked_at: a.pdf_anon_checked_at,
            status: a.status,
            file_path: a.file_path,
            figure_paths: a.figure_paths,
            background: a.background, methods: a.methods, results: a.results, conclusion: a.conclusion,
            topic: a.topic,
            second_topic: a.second_topic,
            authors: sortedAuthors,
            reviews,
            fileUrl,
            avgScore: avg,
            firstAuthor,
          };
        })
      );
      if (active) setRows(enriched);
     } catch (e: any) {
      console.error("SOC dashboard failed to load", e);
      if (active) setLoadError(e?.message ?? "Unknown error");
     } finally {
      if (active) setLoading(false);
     }
    })();
    return () => { active = false; };
  }, [reloadKey]);

  const sorted = useMemo(() => {
    const s = [...rows].sort((a, b) => {
      let cmp = 0;
      if (sortKey === "avgScore") {
        cmp = (a.avgScore ?? -1) - (b.avgScore ?? -1);
      } else {
        cmp = (a[sortKey] ?? "").toString().localeCompare((b[sortKey] ?? "").toString());
      }
      return asc ? cmp : -cmp;
    });
    return s;
  }, [rows, sortKey, asc]);

  if (loading) return <div className="container py-16 text-center text-muted-foreground">Loading…</div>;
  if (loadError) return (
    <div className="container py-16 max-w-xl text-center space-y-3">
      <h1 className="text-2xl font-bold">The SOC dashboard could not load</h1>
      <p className="text-muted-foreground">{loadError}</p>
      <Button onClick={() => setReloadKey((k) => k + 1)}>Try again</Button>
    </div>
  );

  return (
    <div className="container max-w-6xl py-12 space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <h1 className="text-3xl font-bold">SOC dashboard</h1>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <Button size="sm" onClick={doExport} disabled={exporting}>
            {exporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
            Export to Excel
          </Button>
          <Button size="sm" variant="outline" onClick={doProgramme} disabled={docBusy}>
            {docBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileText className="h-4 w-4" />}
            Download programme (Word)
          </Button>
          <span className="ml-2 text-muted-foreground">Sort by:</span>
          {(["firstAuthor", "title", "avgScore"] as SortKey[]).map((k) => (
            <Button key={k} size="sm" variant={sortKey === k ? "default" : "outline"}
              onClick={() => { if (sortKey === k) setAsc(!asc); else { setSortKey(k); setAsc(k !== "avgScore"); } }}>
              {k === "firstAuthor" ? "First author" : k === "title" ? "Title" : "Avg score"}
              {sortKey === k ? (asc ? " ↑" : " ↓") : ""}
            </Button>
          ))}
        </div>
      </div>

      <SocSessionSummary abstracts={rows.map((a) => ({ topic: a.topic?.name ?? null, status: a.status, secondTopic: a.second_topic?.name ?? null }))} />

      <SocEmailPanel />
      <ReassignmentHistory />

      {rows.length > 0 && (
        <SocDecisionsWorkflow abstracts={rows.map((a) => ({
          id: a.id, title: a.title, topic: a.topic?.name ?? null, avgScore: a.avgScore,
          status: a.status, firstAuthor: a.firstAuthor, reviewCount: a.reviews.length,
        }))} />
      )}

      {sorted.length === 0 && (
        <Card><CardContent className="py-10 text-center text-muted-foreground">No submissions yet.</CardContent></Card>
      )}

      {sorted.map((a) => (
        <Card key={a.id} className={a.status === "withdrawn" ? "opacity-60" : undefined}>
          <CardHeader>
            <div className="flex items-start justify-between gap-4 flex-wrap">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <CardTitle><span className="mr-2 font-mono text-sm text-muted-foreground">{formatAbstractNumber(a.abstract_number)}</span>{a.title}</CardTitle>
                  <Badge variant="secondary">{a.topic?.name ?? "No session"}</Badge>
                  {a.second_topic && <Badge variant="outline">2nd: {a.second_topic.name}</Badge>}
                </div>
                <p className="text-sm text-muted-foreground mt-1">
                  {a.authors.map((au) => `${au.name}${au.is_presenting ? "*" : ""}`).join(", ")}
                </p>
                <p className="text-sm mt-1">
                  <span className="font-semibold">Session:</span> {a.topic?.name ?? "No session"}
                  {a.second_topic && <> · <span className="font-semibold">2nd choice:</span> {a.second_topic.name}</>}
                </p>
              </div>
              <div className="text-right space-y-1">
                <Badge variant={a.status === "withdrawn" ? "destructive" : "outline"}>{a.status.replace(/_/g, " ")}</Badge>
                <div className="text-2xl font-bold text-primary">
                  {a.avgScore != null ? a.avgScore.toFixed(2) : "—"}
                </div>
                <div className="text-xs text-muted-foreground">avg of {a.reviews.length} review{a.reviews.length === 1 ? "" : "s"}</div>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <SocScoreTable reviews={a.reviews} />
            {a.fileUrl && (
              <button type="button" onClick={() => setPdf({ path: a.fileUrl!, title: a.title, number: formatAbstractNumber(a.abstract_number) })}
                className="inline-flex items-center gap-1 text-sm text-primary underline">
                <FileText className="h-4 w-4" /> Open PDF{pdfVersionFromPath(a.fileUrl) > 0 ? ` (version ${pdfVersionFromPath(a.fileUrl)})` : ""}
              </button>
            )}
            {a.fileUrl && (
              <label className="ml-4 inline-flex items-center gap-2 text-sm">
                <input type="checkbox" checked={!!a.pdf_anon_checked_at}
                  onChange={async (e) => {
                    const val = e.target.checked ? new Date().toISOString() : null;
                    const { error } = await supabase.from("abstracts").update({ pdf_anon_checked_at: val }).eq("id", a.id);
                    if (!error) a.pdf_anon_checked_at = val;
                    e.target.checked = !!a.pdf_anon_checked_at;
                  }} />
                PDF anonymity checked (no author names)
              </label>
            )}

            <AbstractFigures paths={a.figure_paths} />

            <details className="text-sm">
              <summary className="cursor-pointer font-medium">Structured abstract</summary>
              <div className="mt-2 space-y-2 text-muted-foreground">
                {(["background", "methods", "results", "conclusion"] as const).map((k) => (
                  <div key={k}>
                    <div className="font-semibold text-foreground capitalize">{k}</div>
                    <div className="whitespace-pre-wrap">{a[k] ?? "—"}</div>
                  </div>
                ))}
              </div>
            </details>

            <div>
              <div className="font-semibold text-sm mb-2">Reviews ({a.reviews.length})</div>
              {a.reviews.length === 0 && <div className="text-sm text-muted-foreground">No reviews submitted.</div>}
              <div className="space-y-2">
                {a.reviews.map((r) => {
                  const avg = reviewAverage(r as any);
                  return (
                    <div key={r.id} className="border rounded-md p-3 text-sm space-y-1 break-words">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs text-muted-foreground">Reviewer {r.assignment.reviewer_id.slice(0, 8)}</span>
                        <Badge>{r.recommendation ?? "—"}</Badge>
                        <span className="ml-auto font-semibold">avg {avg?.toFixed(2) ?? "—"}</span>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2 text-xs">
                        <span>Tech: {r.score_technical ?? "—"}</span>
                        <span>Rel: {r.score_relevance ?? "—"}</span>
                        <span>Nov: {r.score_novelty ?? "—"}</span>
                        <span>Repro: {r.score_reproducibility ?? "—"}</span>
                        <span>Fit: {r.score_fit_session ?? "—"}</span>
                      </div>
                      {r.comments_for_authors && <div><span className="font-medium">To authors:</span> {r.comments_for_authors}</div>}
                      {r.comments_for_soc && <div><span className="font-medium">To chairs:</span> {r.comments_for_soc}</div>}
                    </div>
                  );
                })}
              </div>
            </div>
          </CardContent>
        </Card>
      ))}
      <PdfViewerDialog path={pdf?.path ?? null} title={pdf?.title} number={pdf?.number} onClose={() => setPdf(null)} />
    </div>
  );
};

export default Soc;
