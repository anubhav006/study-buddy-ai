import { toast } from "sonner";
import { tiptapToMarkdown } from "./markdown";

type ExportableNote = {
  title: string;
  content: unknown;
};

function download(filename: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function safeFilename(title: string) {
  return (title.trim() || "note").replace(/[\\/:*?"<>|]+/g, "-").slice(0, 80);
}

export function exportMarkdown(note: ExportableNote) {
  const md = `# ${note.title}\n\n${tiptapToMarkdown(note.content)}\n`;
  download(
    `${safeFilename(note.title)}.md`,
    new Blob([md], { type: "text/markdown;charset=utf-8" }),
  );
}

/** Print-friendly styles shared by the PDF window and the Word export. */
const DOC_CSS = `
  body { font-family: Poppins, -apple-system, "Segoe UI", sans-serif; color: #0f1b2d;
         max-width: 720px; margin: 0 auto; padding: 32px 24px; line-height: 1.65; }
  h1, h2, h3 { letter-spacing: -0.02em; line-height: 1.25; }
  h1 { font-size: 1.9em; border-bottom: 2px solid #e8e4d9; padding-bottom: .3em; }
  pre { background: #f4f1e8; border: 1px solid #e8e4d9; border-radius: 8px; padding: 12px 14px;
        overflow-x: auto; page-break-inside: avoid; }
  code { font-family: ui-monospace, "Cascadia Code", Consolas, monospace; font-size: .9em; }
  blockquote { border-left: 3px solid #d4a574; margin-left: 0; padding-left: 14px; color: #45526b; }
  table { border-collapse: collapse; width: 100%; page-break-inside: avoid; }
  th, td { border: 1px solid #d8d2c2; padding: 6px 10px; text-align: left; }
  th { background: #f4f1e8; }
  img { max-width: 100%; border-radius: 8px; }
  ul[data-type="taskList"] { list-style: none; padding-left: 4px; }
  ul[data-type="taskList"] li { display: flex; gap: 8px; }
  a { color: #1e3a5f; }
  @page { margin: 2cm; }
`;

function htmlDocument(note: ExportableNote, bodyHtml: string, forWord: boolean) {
  const head = `<meta charset="utf-8"><title>${escapeHtml(note.title)}</title>
    ${forWord ? "" : '<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@0.16.22/dist/katex.min.css">'}
    <style>${DOC_CSS}</style>`;
  return `<!DOCTYPE html><html><head>${head}</head><body><h1>${escapeHtml(note.title)}</h1>${bodyHtml}</body></html>`;
}

function escapeHtml(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/** Opens a print window (synchronously, to dodge popup blockers) and triggers print → Save as PDF. */
export function exportPdf(note: ExportableNote, editorHtml: string) {
  const win = window.open("", "_blank", "width=900,height=1100");
  if (!win) {
    toast.error("Popup blocked — allow popups to export as PDF.");
    return;
  }
  win.document.write(htmlDocument(note, editorHtml, false));
  win.document.close();
  // Give images/KaTeX CSS a beat to load before the print dialog freezes the frame.
  win.addEventListener("load", () => setTimeout(() => win.print(), 250));
}

/** Word opens HTML wrapped in its namespace envelope natively. Labeled "Word (.doc)" in the UI. */
export function exportDocx(note: ExportableNote, editorHtml: string) {
  const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office"
    xmlns:w="urn:schemas-microsoft-com:office:word"
    xmlns="http://www.w3.org/TR/REC-html40">
    ${htmlDocument(note, editorHtml, true)
      .replace(/^<!DOCTYPE html><html>/, "")
      .replace(/<\/html>$/, "")}
    </html>`;
  download(
    `${safeFilename(note.title)}.doc`,
    new Blob(["﻿", html], { type: "application/msword" }),
  );
}

export function buildShareUrl(token: string) {
  return `${window.location.origin}/shared-note/${token}`;
}
