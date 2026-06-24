// Client-side text extraction for PDF / DOCX / TXT.
// Runs in the browser so we never ship a PDF parser into the Worker SSR bundle.

export type ExtractResult = { text: string; charCount: number };

export async function extractText(file: File): Promise<ExtractResult> {
  const name = file.name.toLowerCase();
  const type = file.type;

  if (name.endsWith(".txt") || type.startsWith("text/")) {
    const text = await file.text();
    return { text, charCount: text.length };
  }

  if (name.endsWith(".docx")) {
    const mammoth = await import("mammoth/mammoth.browser");
    const buf = await file.arrayBuffer();
    const result = await mammoth.extractRawText({ arrayBuffer: buf });
    return { text: result.value, charCount: result.value.length };
  }

  if (name.endsWith(".pdf") || type === "application/pdf") {
    const pdfjs = await import("pdfjs-dist");
    // Use the bundled worker via Vite ?url import.
    const workerUrl = (await import("pdfjs-dist/build/pdf.worker.min.mjs?url"))
      .default;
    (pdfjs as unknown as { GlobalWorkerOptions: { workerSrc: string } }).GlobalWorkerOptions.workerSrc = workerUrl;

    const buf = await file.arrayBuffer();
    const pdf = await pdfjs.getDocument({ data: buf }).promise;
    let text = "";
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const content = await page.getTextContent();
      const pageText = content.items
        .map((it: unknown) => (it as { str?: string }).str ?? "")
        .join(" ");
      text += pageText + "\n\n";
    }
    return { text: text.trim(), charCount: text.length };
  }

  throw new Error("Unsupported file type. Please upload PDF, DOCX, or TXT.");
}
