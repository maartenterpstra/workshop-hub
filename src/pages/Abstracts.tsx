import { useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { ArrowLeft, Download, FileText, Loader2, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";
import { publicationPdfUrl, usePublishedAbstracts, type Publication } from "@/hooks/usePublishedAbstracts";
import { AbstractDialog, KIND_TAG } from "@/components/AbstractDialog";
import { AuthorLine } from "@/components/AuthorLine";
import { NO_SESSION, sessionOf } from "@/lib/abstractBook";
import { landingUrl } from "../../supabase/functions/_shared/publication";

const ALL = "all";

function ItemMeta({ item }: { item: Publication }) {
  const url = landingUrl(item.slug);
  const pdfUrl = publicationPdfUrl(item);
  const structured = {
    "@context": "https://schema.org", "@type": "ScholarlyArticle", headline: item.title,
    author: item.creators.map((c) => ({ "@type": "Person", name: c.name })),
    identifier: item.doi ? "https://doi.org/" + item.doi : url, url, abstract: item.abstract_text,
    license: "https://creativecommons.org/licenses/by/4.0/",
    ...(item.published_at ? { datePublished: item.published_at } : {}),
    ...(pdfUrl ? { encoding: { "@type": "MediaObject", contentUrl: pdfUrl, encodingFormat: "application/pdf" } } : {}),
  };
  return (
    <Helmet>
      <title>{item.title} | AIinRT2027</title>
      <meta name="description" content={item.abstract_text.slice(0, 155)} />
      <link rel="canonical" href={url} />
      <meta property="og:title" content={item.title} />
      <meta property="og:url" content={url} />
      <meta name="citation_title" content={item.title} />
      {item.creators.map((c) => <meta key={c.name} name="citation_author" content={c.name} />)}
      <meta name="citation_conference_title" content="AIinRT2027" />
      <meta name="citation_publication_date" content="2027/04/01" />
      {item.doi && <meta name="citation_doi" content={item.doi} />}
      {pdfUrl && <meta name="citation_pdf_url" content={pdfUrl} />}
      <script type="application/ld+json">{JSON.stringify(structured)}</script>
    </Helmet>
  );
}

export default function Abstracts() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const { data: all = [], isLoading, error, refetch } = usePublishedAbstracts();
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [progress, setProgress] = useState("");

  const session = params.get("session") ?? ALL;
  const search = params.get("q") ?? "";
  const setParam = (k: string, v: string) => setParams((prev) => { const n = new URLSearchParams(prev); if (v && v !== ALL) n.set(k, v); else n.delete(k); return n; }, { replace: true });

  const items = useMemo(() => all.filter((p) => p.kind !== "book"), [all]);
  const books = useMemo(() => all.filter((p) => p.kind === "book"), [all]);
  const sessionNames = useMemo(() => [...new Set(items.map(sessionOf))].sort((a, b) => Number(a === NO_SESSION) - Number(b === NO_SESSION) || a.localeCompare(b)), [items]);
  const inSession = useMemo(() => items.filter((p) => session === ALL || sessionOf(p) === session), [items, session]);
  const visible = useMemo(() => inSession
    .filter((p) => `${p.title} ${p.creators.map((c) => c.name).join(" ")} ${p.session_name ?? ""}`.toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => sessionOf(a).localeCompare(sessionOf(b)) || a.kind.localeCompare(b.kind) || a.slug.localeCompare(b.slug, undefined, { numeric: true })), [inSession, search]);

  const item = slug ? all.find((p) => p.slug === slug) : undefined;
  const listPath = { pathname: "/abstracts", search: params.toString() ? `?${params}` : "" };

  if (isLoading) return <div className="container py-16" role="status">Loading abstracts…</div>;
  if (error) return <div className="container py-16"><p>Abstracts could not be loaded.</p><Button onClick={() => refetch()}>Try again</Button></div>;
  if (slug && !item) return (
    <div className="container py-16 space-y-4">
      <h1 className="text-3xl font-bold">Abstract not published</h1>
      <p className="text-muted-foreground">This abstract has not been released for public access.</p>
      <Button asChild variant="outline"><Link to="/abstracts"><ArrowLeft />All abstracts</Link></Button>
      <Helmet><meta name="robots" content="noindex" /></Helmet>
    </div>
  );

  const toggle = (s: string, on: boolean) => setPicked((prev) => { const n = new Set(prev); if (on) n.add(s); else n.delete(s); return n; });
  const chosen = picked.size ? items.filter((p) => picked.has(p.slug)) : inSession;
  const downloadBook = async () => {
    if (!chosen.length) return;
    setProgress("Preparing the abstract book…");
    try {
      const { abstractBook } = await import("@/lib/abstractBook");
      const label = picked.size ? `Selection of ${chosen.length} abstracts` : session === ALL ? "All published abstracts" : session;
      const blob = await abstractBook(chosen, (n) => setProgress(`Adding abstract ${n} of ${chosen.length}…`), label);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = `AIinRT2027-abstract-book${picked.size ? "-selection" : session === ALL ? "" : "-" + session.replace(/[^a-zA-Z0-9]+/g, "-").replace(/-$/, "")}.pdf`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30_000);
      toast.success(`Abstract book with ${chosen.length} abstracts downloaded.`);
    } catch (e) { toast.error((e as Error).message || "Could not build the abstract book."); }
    finally { setProgress(""); }
  };

  return (
    <div className="container max-w-5xl py-12 px-4">
      {item ? <ItemMeta item={item} /> : (
        <Helmet>
          <title>Published abstracts | AIinRT2027</title>
          <meta name="description" content="Accepted talks, physical posters, online posters and invited talks from AIinRT2027, with permanent DOI citations and archived abstract PDFs." />
          <link rel="canonical" href={landingUrl("").replace(/\/$/, "")} />
        </Helmet>
      )}
      <div className="border-b border-border pb-8 mb-8">
        <h1 className="text-4xl font-bold mb-4">AIinRT2027 abstracts</h1>
        <p className="text-muted-foreground">Utrecht · 1–2 April 2027</p>
        <p className="mt-3 max-w-3xl text-sm text-muted-foreground">Physical posters are presented at the venue. Online posters need no physical poster space; attending authors may use the provided PCs during breaks to discuss their work. DOI records archive the abstract only.</p>
        <p className="mt-3 max-w-3xl rounded-lg border border-border bg-muted/30 p-4 text-sm text-muted-foreground" data-testid="publication-timeline"><strong className="text-foreground">Publication timeline:</strong> authors respond by 15 January 2027. With their permission, abstract text and author PDFs with figures appear after 15 January. DOI links become available after 2 April 2027.</p>
      </div>

      {!items.length && !books.length ? (
        <div className="py-10 border-t border-border">
          <FileText className="text-primary mb-4" />
          <h2 className="text-xl font-semibold">Consented abstracts appear after 15 January 2027</h2>
          <p className="text-muted-foreground mt-2">Only accepted abstracts with explicit author permission are shown. Their text and original PDFs with figures appear first; DOI links follow after 2 April 2027.</p>
        </div>
      ) : (
        <>
          {books.map((b) => (
            <div key={b.slug} className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border p-4">
              <div className="min-w-0">
                <p className="font-semibold">{b.title}</p>
                <p className="font-mono text-xs text-muted-foreground break-all">DOI {b.doi}</p>
              </div>
              {b.pdf_url && <Button asChild variant="outline"><a href={b.pdf_url} target="_blank" rel="noopener noreferrer"><Download size={16} />Official abstract book</a></Button>}
            </div>
          ))}

          <div className="relative mb-4">
            <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
            <Input aria-label="Search published abstracts" className="pl-9" value={search} onChange={(e) => setParam("q", e.target.value)} placeholder="Search titles, authors or sessions" />
          </div>

          <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Session">
            {[ALL, ...sessionNames].map((s) => (
              <Button key={s} size="sm" variant={session === s ? "default" : "outline"} aria-pressed={session === s} onClick={() => setParam("session", s)}>
                {s === ALL ? "All sessions" : s} ({s === ALL ? items.length : items.filter((p) => sessionOf(p) === s).length})
              </Button>
            ))}
          </div>

          <div className="mb-6 flex flex-wrap items-center gap-2 rounded-lg bg-muted/40 p-3 text-sm">
            <Button size="sm" onClick={downloadBook} disabled={Boolean(progress) || !chosen.length}>
              {progress ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
              Download abstract book (PDF)
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setPicked((prev) => new Set([...prev, ...visible.map((p) => p.slug)]))} disabled={!visible.length}>
              {session === ALL ? "Select all shown" : "Select all in this session"}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setPicked(new Set())} disabled={!picked.size}>Clear</Button>
            <span className="text-muted-foreground" role="status">
              {progress || (picked.size ? `${picked.size} selected` : `Nothing ticked: the book will contain ${session === ALL ? "all" : "this session's"} ${inSession.length} abstracts.`)}
            </span>
          </div>

          <ul className="divide-y divide-border">
            {visible.map((p) => (
              <li key={p.slug} className="flex gap-3 py-5">
                <Checkbox className="mt-1.5" checked={picked.has(p.slug)} onCheckedChange={(v) => toggle(p.slug, v === true)} aria-label={`Select ${p.title}`} />
                <div className="min-w-0 flex-1">
                  <div className="mb-1.5 flex flex-wrap items-center gap-2">
                    <Badge variant={p.kind === "online" || p.kind === "poster" ? "secondary" : "default"}>{KIND_TAG[p.kind] ?? p.kind}</Badge>
                    <span className="text-xs text-muted-foreground">{sessionOf(p)}</span>
                  </div>
                  <Link to={{ pathname: "/abstracts/" + p.slug, search: listPath.search }} className="text-lg font-semibold text-primary hover:underline break-words">{p.title}</Link>
                  <AuthorLine authors={p.creators} className="mt-2" />
                  <p className="font-mono text-xs mt-2 break-all text-muted-foreground">{p.doi ? `DOI ${p.doi}` : "DOI available after 2 April 2027, once archived."}</p>
                </div>
              </li>
            ))}
          </ul>
          {!visible.length && <p className="py-6 text-muted-foreground">No published abstracts match.</p>}
        </>
      )}

      <AbstractDialog
        open={Boolean(item)}
        onOpenChange={(o) => { if (!o) navigate(listPath); }}
        item={item ? { title: item.title, kind: item.kind, session: item.session_name, authors: item.creators, doi: item.doi, slug: item.slug, publication: item } : null}
      />
    </div>
  );
}
