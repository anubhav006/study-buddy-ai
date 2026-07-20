import { marked } from "marked";

/**
 * Hand-rolled walkers over the fixed Tiptap node set used by the notes editor.
 * We control the schema (see tiptap-extensions.ts), so an exhaustive switch is
 * safer and lighter than pulling in a generic serializer dependency.
 */

type TiptapMark = { type: string; attrs?: Record<string, unknown> };
type TiptapNode = {
  type?: string;
  text?: string;
  attrs?: Record<string, unknown>;
  marks?: TiptapMark[];
  content?: TiptapNode[];
};

function applyMarks(text: string, marks: TiptapMark[] | undefined): string {
  if (!marks?.length) return text;
  let out = text;
  for (const mark of marks) {
    switch (mark.type) {
      case "bold":
        out = `**${out}**`;
        break;
      case "italic":
        out = `*${out}*`;
        break;
      case "strike":
        out = `~~${out}~~`;
        break;
      case "underline":
        out = `<u>${out}</u>`;
        break;
      case "code":
        out = `\`${out}\``;
        break;
      case "link":
        out = `[${out}](${String(mark.attrs?.href ?? "")})`;
        break;
    }
  }
  return out;
}

function inline(nodes: TiptapNode[] | undefined): string {
  if (!nodes) return "";
  return nodes
    .map((n) => {
      if (n.type === "text") return applyMarks(n.text ?? "", n.marks);
      if (n.type === "hardBreak") return "  \n";
      if (n.type === "inlineMath") return `$${String(n.attrs?.latex ?? "")}$`;
      if (n.type === "image")
        return `![${String(n.attrs?.alt ?? "")}](${String(n.attrs?.src ?? "")})`;
      return inline(n.content);
    })
    .join("");
}

function block(node: TiptapNode, depth: number): string {
  const indent = "  ".repeat(depth);
  switch (node.type) {
    case "paragraph":
      return inline(node.content);
    case "heading":
      return `${"#".repeat(Number(node.attrs?.level ?? 1))} ${inline(node.content)}`;
    case "bulletList":
      return (node.content ?? []).map((li) => `${indent}- ${listItem(li, depth)}`).join("\n");
    case "orderedList": {
      const start = Number(node.attrs?.start ?? 1);
      return (node.content ?? [])
        .map((li, i) => `${indent}${start + i}. ${listItem(li, depth)}`)
        .join("\n");
    }
    case "taskList":
      return (node.content ?? [])
        .map((li) => `${indent}- [${li.attrs?.checked ? "x" : " "}] ${listItem(li, depth)}`)
        .join("\n");
    case "blockquote":
      return (node.content ?? [])
        .map((child) =>
          block(child, depth)
            .split("\n")
            .map((l) => `> ${l}`)
            .join("\n"),
        )
        .join("\n>\n");
    case "codeBlock":
      return `\`\`\`${String(node.attrs?.language ?? "")}\n${inline(node.content)}\n\`\`\``;
    case "horizontalRule":
      return "---";
    case "image":
      return `![${String(node.attrs?.alt ?? "")}](${String(node.attrs?.src ?? "")})`;
    case "blockMath":
      return `$$\n${String(node.attrs?.latex ?? "")}\n$$`;
    case "table":
      return table(node);
    default:
      return inline(node.content);
  }
}

/** First paragraph inline, nested blocks (sub-lists) on following indented lines. */
function listItem(li: TiptapNode, depth: number): string {
  const children = li.content ?? [];
  const parts: string[] = [];
  for (const child of children) {
    if (child.type === "paragraph") parts.push(inline(child.content));
    else parts.push("\n" + block(child, depth + 1));
  }
  return parts.join("");
}

function table(node: TiptapNode): string {
  const rows = node.content ?? [];
  const lines: string[] = [];
  rows.forEach((row, rowIndex) => {
    const cells = (row.content ?? []).map((cell) =>
      (cell.content ?? [])
        .map((p) => inline(p.content))
        .join(" ")
        .replace(/\|/g, "\\|"),
    );
    lines.push(`| ${cells.join(" | ")} |`);
    if (rowIndex === 0) lines.push(`| ${cells.map(() => "---").join(" | ")} |`);
  });
  return lines.join("\n");
}

export function tiptapToMarkdown(doc: unknown): string {
  const root = doc as TiptapNode | null;
  if (!root?.content) return "";
  return root.content
    .map((node) => block(node, 0))
    .filter((s) => s.length > 0)
    .join("\n\n");
}

export function tiptapToPlainText(doc: unknown): string {
  const root = doc as TiptapNode | null;
  if (!root) return "";
  const parts: string[] = [];
  const walk = (node: TiptapNode) => {
    if (node.type === "text") parts.push(node.text ?? "");
    node.content?.forEach(walk);
    // Block boundaries become newlines so word counting and snippets stay sane.
    if (node.type && node.type !== "text" && node.type !== "hardBreak") parts.push("\n");
  };
  walk(root);
  return parts
    .join("")
    .replace(/\n{2,}/g, "\n")
    .trim();
}

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

/** AI responses arrive as Markdown; Tiptap ingests HTML. */
export function markdownToHtml(md: string): string {
  return marked.parse(md, { async: false, gfm: true, breaks: false });
}
