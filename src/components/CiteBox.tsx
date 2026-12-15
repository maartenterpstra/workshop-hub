import { Button } from "@/components/ui/button";
import { Copy, Download } from "lucide-react";
import { toast } from "sonner";
import { citation, type Creator } from "../../supabase/functions/_shared/publication";

const FORMATS = [
  { key: "bibtex", label: ".bib", ext: "bib", type: "application/x-bibtex" },
  { key: "ris", label: ".ris", ext: "ris", type: "application/x-research-info-systems" },
  { key: "csl", label: "CSL-JSON", ext: "json", type: "application/vnd.citationstyles.csl+json" },
] as const;

export function CiteBox({ item }: { item: { title: string; creators: Creator[]; doi?: string | null; slug: string } }) {
  const c = citation(item);
  const save = (f: (typeof FORMATS)[number]) => {
    const url = URL.createObjectURL(new Blob([c[f.key]], { type: f.type }));
    const a = document.createElement("a");
    a.href = url; a.download = `AIinRT2027-${item.slug.replace(/[^a-zA-Z0-9-]/g, "_")}.${f.ext}`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return (
    <div className="space-y-2">
      <pre className="whitespace-pre-wrap break-words text-xs bg-muted p-3 rounded-md">{c.apa}</pre>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="ghost" onClick={() => navigator.clipboard.writeText(c.apa).then(() => toast.success("Citation copied.")).catch(() => toast.error("Could not copy the citation."))}><Copy size={14} />Copy</Button>
        {FORMATS.map((f) => <Button key={f.key} size="sm" variant="outline" onClick={() => save(f)}><Download size={14} />{f.label}</Button>)}
      </div>
    </div>
  );
}
