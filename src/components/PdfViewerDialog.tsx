import { useEffect, useRef, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Download, ExternalLink, Loader2, ZoomIn, ZoomOut } from "lucide-react";
import * as pdfjs from "pdfjs-dist";
import pdfWorkerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { supabase } from "@/integrations/supabase/client";
import { stripPdfMetadata } from "@/lib/pdfAnonymize";
import { fileNameFromPath } from "@/lib/abstractNumber";

pdfjs.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

/** Opens a private abstract PDF in-page via the signed-in user's own access (no shareable link).
 *  Pages are drawn to canvases with pdf.js because browsers often refuse to show PDFs in embedded frames. */
const PdfViewerDialog = ({ path, title, number, onClose }: { path: string | null; title?: string; number?: string; onClose: () => void }) => {
  const [url, setUrl] = useState<string | null>(null);
  const [bytes, setBytes] = useState<ArrayBuffer | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [renderError, setRenderError] = useState(false);
  const [rendering, setRendering] = useState(false);
  const [zoom, setZoom] = useState(1);
  const pagesRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!path) return;
    let objectUrl: string | null = null;
    let cancelled = false;
    setUrl(null); setBytes(null); setError(null); setRenderError(false); setZoom(1);
    supabase.storage.from("abstracts").download(path).then(async ({ data, error }) => {
      if (cancelled) return;
      if (error || !data) { setError("The PDF could not be loaded. Please refresh the page and try again, or contact the organizers."); return; }
      const clean = await stripPdfMetadata(await data.arrayBuffer(), number ?? "Abstract");
      if (cancelled) return;
      objectUrl = URL.createObjectURL(clean);
      setUrl(objectUrl);
      setBytes(await clean.arrayBuffer());
    });
    return () => { cancelled = true; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [path, number]);

  useEffect(() => {
    const container = pagesRef.current;
    if (!bytes || !container) return;
    let cancelled = false;
    setRendering(true); setRenderError(false);
    (async () => {
      try {
        const doc = await pdfjs.getDocument({ data: bytes.slice(0) }).promise;
        if (cancelled) return;
        container.innerHTML = "";
        const width = Math.max(300, container.clientWidth - 32) * zoom;
        const ratio = window.devicePixelRatio || 1;
        for (let n = 1; n <= doc.numPages; n++) {
          const page = await doc.getPage(n);
          if (cancelled) return;
          const base = page.getViewport({ scale: 1 });
          const viewport = page.getViewport({ scale: (width / base.width) * ratio });
          const canvas = document.createElement("canvas");
          canvas.width = viewport.width; canvas.height = viewport.height;
          canvas.style.width = `${viewport.width / ratio}px`;
          canvas.className = "mx-auto mb-4 block bg-white shadow";
          canvas.setAttribute("aria-label", `Page ${n} of ${doc.numPages}`);
          canvas.setAttribute("role", "img");
          container.appendChild(canvas);
          await page.render({ canvasContext: canvas.getContext("2d")!, viewport }).promise;
        }
      } catch (e) {
        console.error("PDF render failed", e);
        if (!cancelled) setRenderError(true);
      } finally {
        if (!cancelled) setRendering(false);
      }
    })();
    return () => { cancelled = true; };
  }, [bytes, zoom]);

  const fileName = path ? fileNameFromPath(path) : `${number ?? "abstract"}.pdf`;

  return (
    <Dialog open={!!path} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-5xl w-[95vw] h-[90vh] flex flex-col">
        <DialogHeader><DialogTitle className="pr-8">{number ? `${number} · ` : ""}{title ?? "Abstract PDF"}</DialogTitle></DialogHeader>
        {url && (
          <div className="flex flex-wrap gap-2">
            <Button asChild size="sm" variant="outline"><a href={url} download={fileName}><Download className="h-4 w-4" /> Download</a></Button>
            <Button asChild size="sm" variant="outline"><a href={url} target="_blank" rel="noopener noreferrer"><ExternalLink className="h-4 w-4" /> Open in new tab</a></Button>
            <Button size="sm" variant="outline" aria-label="Zoom out" disabled={zoom <= 0.5} onClick={() => setZoom((z) => Math.max(0.5, z - 0.25))}><ZoomOut className="h-4 w-4" /></Button>
            <Button size="sm" variant="outline" aria-label="Zoom in" disabled={zoom >= 3} onClick={() => setZoom((z) => Math.min(3, z + 0.25))}><ZoomIn className="h-4 w-4" /></Button>
            {rendering && <Loader2 className="h-4 w-4 self-center animate-spin text-muted-foreground" />}
          </div>
        )}
        <div className="flex-1 min-h-0 overflow-auto rounded-md border bg-muted p-4">
          {error ? <p className="text-sm text-destructive">{error}</p>
            : renderError ? <p className="text-sm text-destructive">This PDF could not be shown here. Use “Download” or “Open in new tab” above.</p>
            : !url ? <div className="flex h-full items-center justify-center"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
            : null}
          <div ref={pagesRef} data-testid="pdf-pages" className={error || renderError ? "hidden" : ""} />
        </div>
      </DialogContent>
    </Dialog>
  );
};
export default PdfViewerDialog;
