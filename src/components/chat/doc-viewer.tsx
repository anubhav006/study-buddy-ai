import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  ExternalLink,
  FileText,
  Loader2,
  RotateCw,
  Search,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";

export type ViewerDoc = {
  id: string;
  title: string;
  file_type: string;
  file_path: string;
  extracted_text: string | null;
};

export function DocViewer({
  doc,
  page,
  onClose,
}: {
  doc: ViewerDoc;
  page: number;
  onClose?: () => void;
}) {
  const isPdf = doc.file_type.toLowerCase() === "pdf";
  const [zoom, setZoom] = useState(100);
  const [reloadKey, setReloadKey] = useState(0);
  const [textQuery, setTextQuery] = useState("");

  const signed = useQuery({
    queryKey: ["signed-url", doc.file_path],
    enabled: isPdf,
    staleTime: 50 * 60 * 1000,
    queryFn: async () => {
      const { data, error } = await supabase.storage
        .from("documents")
        .createSignedUrl(doc.file_path, 3600);
      if (error) throw error;
      return data.signedUrl;
    },
  });

  // Native PDF viewer params — page jump + zoom come free in the browser viewer.
  const pdfSrc = signed.data
    ? `${signed.data}#page=${page}&zoom=${zoom}&view=FitH&toolbar=1`
    : "";

  return (
    <div className="flex h-full flex-col">
      <div className="flex min-w-0 flex-wrap items-center gap-1 border-b border-border px-2 py-2 sm:px-3">
        <FileText className="h-4 w-4 shrink-0 text-accent" />
        <span className="mr-auto min-w-0 flex-1 truncate text-sm font-medium">{doc.title}</span>
        {isPdf && (
          <>
            <Button
              variant="ghost"
              size="icon"
              className="h-11 w-11 sm:h-8 sm:w-8"
              aria-label="Zoom out"
              onClick={() => setZoom((z) => Math.max(50, z - 25))}
            >
              <ZoomOut className="h-4 w-4" />
            </Button>
            <span className="w-10 text-center text-xs text-muted-foreground">{zoom}%</span>
            <Button
              variant="ghost"
              size="icon"
              className="h-11 w-11 sm:h-8 sm:w-8"
              aria-label="Zoom in"
              onClick={() => setZoom((z) => Math.min(250, z + 25))}
            >
              <ZoomIn className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-11 w-11 sm:h-8 sm:w-8"
              aria-label="Reload document"
              onClick={() => setReloadKey((k) => k + 1)}
            >
              <RotateCw className="h-4 w-4" />
            </Button>
            {signed.data && (
              <Button
                variant="ghost"
                size="icon"
                className="h-11 w-11 sm:h-8 sm:w-8"
                aria-label="Open in new tab"
                asChild
              >
                <a href={signed.data} target="_blank" rel="noreferrer">
                  <ExternalLink className="h-4 w-4" />
                </a>
              </Button>
            )}
          </>
        )}
        {onClose && (
          <Button variant="ghost" size="sm" className="ml-1" onClick={onClose}>
            Close
          </Button>
        )}
      </div>

      <div className="relative flex-1 overflow-hidden bg-muted/30">
        {isPdf ? (
          signed.isLoading ? (
            <div className="grid h-full place-items-center">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : signed.isError ? (
            <div className="grid h-full place-items-center p-6 text-center text-sm text-destructive">
              Could not load the PDF.
            </div>
          ) : (
            <iframe
              key={`${page}-${zoom}-${reloadKey}`}
              src={pdfSrc}
              title={doc.title}
              className="h-full w-full border-0"
            />
          )
        ) : (
          <TextView text={doc.extracted_text ?? ""} query={textQuery} onQuery={setTextQuery} />
        )}
      </div>
    </div>
  );
}

// Fallback reader for non-PDF documents (DOCX/TXT) with in-panel search highlight.
function TextView({
  text,
  query,
  onQuery,
}: {
  text: string;
  query: string;
  onQuery: (v: string) => void;
}) {
  const segments = useMemo(() => {
    if (!query.trim()) return [{ text, hit: false }];
    const q = query.trim();
    const parts: { text: string; hit: boolean }[] = [];
    const lower = text.toLowerCase();
    const ql = q.toLowerCase();
    let i = 0;
    while (i < text.length) {
      const idx = lower.indexOf(ql, i);
      if (idx === -1) {
        parts.push({ text: text.slice(i), hit: false });
        break;
      }
      if (idx > i) parts.push({ text: text.slice(i, idx), hit: false });
      parts.push({ text: text.slice(idx, idx + q.length), hit: true });
      i = idx + q.length;
    }
    return parts;
  }, [text, query]);

  return (
    <div className="flex h-full flex-col">
      <div className="border-b border-border p-2">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            value={query}
            onChange={(e) => onQuery(e.target.value)}
            placeholder="Search inside document..."
            aria-label="Search inside document"
            className="h-9 w-full rounded-lg border border-input bg-card pl-8 pr-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </div>
      </div>
      <div className="flex-1 overflow-y-auto p-4">
        <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground/90">
          {segments.map((s, i) =>
            s.hit ? (
              <mark key={i} className={cn("rounded bg-accent/40 px-0.5")}>
                {s.text}
              </mark>
            ) : (
              <span key={i}>{s.text}</span>
            ),
          )}
        </p>
      </div>
    </div>
  );
}
