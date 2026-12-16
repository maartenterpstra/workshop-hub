import { Link } from "react-router-dom";
import { Download, ExternalLink, Link2 } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AuthorLine } from "@/components/AuthorLine";
import { CiteBox } from "@/components/CiteBox";
import { publicationPdfUrl, type Publication } from "@/hooks/usePublishedAbstracts";
import type { AuthorInput } from "@/lib/authorAffiliations";

export const KIND_TAG: Record<string, string> = { oral: "Oral", poster: "Physical poster", online: "Online poster", invited: "Invited", book: "Abstract book" };

export type AbstractDialogItem = {
  title: string; kind: string; session?: string | null; time?: string | null;
  presenter?: string | null; presenterAffiliation?: string | null;
  authors: AuthorInput[]; doi?: string | null; slug?: string | null;
  /** Present only once the abstract is released with the authors' permission. */
  publication?: Publication | null;
};

/** Pop-up for one abstract: tag, session, presenter, authors, and the abstract text once it is released. */
export function AbstractDialog({ item, open, onOpenChange, showLink = false }: {
  item: AbstractDialogItem | null; open: boolean; onOpenChange: (open: boolean) => void; showLink?: boolean;
}) {
  if (!item) return null;
  const p = item.publication;
  const doi = p?.doi ?? item.doi;
  const pdfUrl = p ? publicationPdfUrl(p) : null;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[88vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={item.kind === "online" || item.kind === "poster" ? "secondary" : "default"}>{KIND_TAG[item.kind] ?? item.kind}</Badge>
            {item.session && <Badge variant="outline">{item.session}</Badge>}
            {item.time && <span className="font-mono text-xs text-muted-foreground">{item.time}</span>}
          </div>
          <DialogTitle className="text-left text-xl leading-snug break-words">{item.title}</DialogTitle>
          <DialogDescription className="text-left">
            {item.presenter ? <>Presented by <span className="font-medium text-foreground">{item.presenter}</span>{item.presenterAffiliation ? ` · ${item.presenterAffiliation}` : ""}</> : "AIinRT2027, Utrecht, 1–2 April 2027"}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-5">
          <AuthorLine authors={item.authors} />
          <section>
            <h3 className="mb-2 text-sm font-semibold">Abstract</h3>
            {p ? <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">{p.abstract_text}</p>
              : <p className="text-sm italic text-muted-foreground">With author permission, abstract text and the author PDF appear after 15 January 2027.</p>}
          </section>
          {(p || doi) && (
            <div className="flex flex-wrap gap-2">
              {pdfUrl && <Button asChild size="sm"><a href={pdfUrl} target="_blank" rel="noopener noreferrer"><Download size={14} />Author PDF with figures</a></Button>}
              {doi && <Button asChild size="sm" variant="outline"><a href={"https://doi.org/" + doi} target="_blank" rel="noopener noreferrer"><ExternalLink size={14} />{doi}</a></Button>}
              {p?.record_url && <Button asChild size="sm" variant="outline"><a href={p.record_url} target="_blank" rel="noopener noreferrer">Zenodo record</a></Button>}
              {showLink && item.slug && <Button asChild size="sm" variant="ghost"><Link to={"/abstracts/" + item.slug}><Link2 size={14} />Permanent page</Link></Button>}
            </div>
          )}
          <section className="border-t border-border pt-4">
            <h3 className="mb-2 text-sm font-semibold">Cite this</h3>
            <CiteBox item={{ title: item.title, creators: (p?.creators ?? item.authors.map((a) => ({ name: a.name }))), doi, slug: item.slug ?? item.title.slice(0, 40) }} />
            {p && <p className="mt-3 text-xs text-muted-foreground">Creative Commons Attribution 4.0 · AIinRT2027, Utrecht, 1–2 April 2027</p>}
          </section>
        </div>
      </DialogContent>
    </Dialog>
  );
}
