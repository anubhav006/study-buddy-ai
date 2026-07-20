"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import type { Editor } from "@tiptap/react";
import {
  ArrowDownToLine,
  BookOpenCheck,
  Brain,
  Copy,
  FileText,
  HelpCircle,
  Layers,
  ListChecks,
  Loader2,
  Minimize2,
  PenLine,
  Replace,
  ScrollText,
  Send,
  Sigma,
  Sparkles,
  Wand2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { MessageResponse } from "@/components/ai-elements/message";
import { supabase } from "@/integrations/supabase/client";
import {
  askAboutNote,
  extractFormulas,
  generateFlashcardsFromNote,
  generateMindMap,
  generateQuizFromNote,
  generateRevisionNotes,
  noteAiAction,
} from "@/lib/notes-ai.functions";
import { markdownToHtml } from "@/lib/notes/markdown";
import { cn } from "@/lib/utils";

type WritingAction =
  | "summarize"
  | "rewrite"
  | "simplify"
  | "expand"
  | "improve"
  | "keypoints"
  | "continue";

const WRITING_ACTIONS: {
  key: WritingAction;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { key: "summarize", label: "Summarize", icon: ScrollText },
  { key: "rewrite", label: "Rewrite", icon: Wand2 },
  { key: "simplify", label: "Simplify", icon: Minimize2 },
  { key: "expand", label: "Expand", icon: ArrowDownToLine },
  { key: "improve", label: "Improve", icon: PenLine },
  { key: "keypoints", label: "Key Points", icon: ListChecks },
  { key: "continue", label: "Continue", icon: Sparkles },
];

type AiResult = { label: string; markdown: string; insertable: boolean };

/**
 * Right panel: AI writing actions, ask-AI, study tools, and linked-document
 * context. Results land in a preview card with insert / replace / copy.
 */
export function NoteAiPanel({
  noteId,
  documentId,
  editor,
  flush,
}: {
  noteId: string;
  documentId: string | null;
  editor: Editor | null;
  /** Persist pending edits before the server reads content_text. */
  flush: () => Promise<void>;
}) {
  const navigate = useNavigate();
  const actionFn = useServerFn(noteAiAction);
  const askFn = useServerFn(askAboutNote);
  const flashcardsFn = useServerFn(generateFlashcardsFromNote);
  const quizFn = useServerFn(generateQuizFromNote);
  const mindMapFn = useServerFn(generateMindMap);
  const revisionFn = useServerFn(generateRevisionNotes);
  const formulasFn = useServerFn(extractFormulas);

  const [busy, setBusy] = useState<string | null>(null);
  const [result, setResult] = useState<AiResult | null>(null);
  const [question, setQuestion] = useState("");

  const doc = useQuery({
    queryKey: ["note-doc", documentId],
    enabled: !!documentId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("documents")
        .select("id, title, char_count")
        .eq("id", documentId!)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  function selectionText() {
    if (!editor) return undefined;
    const { from, to, empty } = editor.state.selection;
    if (empty) return undefined;
    return editor.state.doc.textBetween(from, to, "\n").trim() || undefined;
  }

  async function run(label: string, fn: () => Promise<void>) {
    if (busy) return;
    setBusy(label);
    try {
      await flush();
      await fn();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "AI request failed");
    } finally {
      setBusy(null);
    }
  }

  const runWriting = (action: WritingAction, label: string) =>
    run(action, async () => {
      const res = await actionFn({
        data: { noteId, action, text: action === "continue" ? undefined : selectionText() },
      });
      setResult({ label, markdown: res.markdown, insertable: true });
    });

  const runAsk = () => {
    const q = question.trim();
    if (!q) return;
    void run("ask", async () => {
      const res = await askFn({ data: { noteId, question: q, selection: selectionText() } });
      setResult({ label: "Answer", markdown: res.markdown, insertable: true });
      setQuestion("");
    });
  };

  const hadSelection = !!selectionText();

  function insertResult(replace: boolean) {
    if (!editor || !result) return;
    const html = markdownToHtml(result.markdown);
    const chain = editor.chain().focus();
    if (replace && !editor.state.selection.empty) chain.deleteSelection().insertContent(html).run();
    else chain.focus("end").insertContent(html).run();
    toast.success(replace ? "Selection replaced" : "Inserted into note");
    setResult(null);
  }

  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      <ScrollArea className="min-h-0 flex-1 pr-1">
        <div className="space-y-4">
          {/* Writing actions */}
          <section>
            <PanelHeading icon={Wand2}>
              Writing Tools
              {hadSelection && (
                <span className="ml-auto rounded-full bg-accent/15 px-2 py-0.5 text-[9px] font-semibold tracking-wide text-accent uppercase">
                  Selection
                </span>
              )}
            </PanelHeading>
            <div className="grid grid-cols-2 gap-1.5">
              {WRITING_ACTIONS.map(({ key, label, icon: Icon }) => (
                <Button
                  key={key}
                  variant="outline"
                  size="sm"
                  disabled={!!busy}
                  onClick={() => runWriting(key, label)}
                  className="h-8 justify-start gap-1.5 rounded-lg px-2 text-xs"
                >
                  {busy === key ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Icon className="h-3.5 w-3.5 text-accent" />
                  )}
                  {label}
                </Button>
              ))}
            </div>
          </section>

          {/* Study tools */}
          <section>
            <PanelHeading icon={Brain}>Study Tools</PanelHeading>
            <div className="space-y-1.5">
              <StudyToolButton
                icon={Layers}
                label="Generate Flashcards"
                hint="Creates a deck from this note"
                busy={busy === "flashcards"}
                disabled={!!busy}
                onClick={() =>
                  run("flashcards", async () => {
                    const res = await flashcardsFn({ data: { noteId, count: 12 } });
                    toast.success(`Deck created with ${res.count} cards`);
                    navigate({ to: "/flashcards", search: { deck: res.deckId } });
                  })
                }
              />
              <StudyToolButton
                icon={HelpCircle}
                label="Generate Quiz"
                hint="8 multiple-choice questions"
                busy={busy === "quiz"}
                disabled={!!busy}
                onClick={() =>
                  run("quiz", async () => {
                    const res = await quizFn({ data: { noteId, count: 8 } });
                    toast.success("Quiz ready");
                    navigate({ to: "/quizzes/$quizId", params: { quizId: res.quizId } });
                  })
                }
              />
              <StudyToolButton
                icon={Brain}
                label="Mind Map"
                hint="Visual concept map"
                busy={busy === "mindmap"}
                disabled={!!busy}
                onClick={() =>
                  run("mindmap", async () => {
                    const res = await mindMapFn({ data: { noteId } });
                    setResult({
                      label: "Mind Map",
                      markdown: "```mermaid\n" + res.mermaid + "\n```",
                      insertable: false,
                    });
                  })
                }
              />
              <StudyToolButton
                icon={BookOpenCheck}
                label="Revision Sheet"
                hint="Condensed exam-night review"
                busy={busy === "revision"}
                disabled={!!busy}
                onClick={() =>
                  run("revision", async () => {
                    const res = await revisionFn({ data: { noteId } });
                    setResult({
                      label: "Revision Sheet",
                      markdown: res.markdown,
                      insertable: true,
                    });
                  })
                }
              />
              <StudyToolButton
                icon={Sigma}
                label="Extract Formulas"
                hint="Every equation, explained"
                busy={busy === "formulas"}
                disabled={!!busy}
                onClick={() =>
                  run("formulas", async () => {
                    const res = await formulasFn({ data: { noteId } });
                    setResult({ label: "Formulas", markdown: res.markdown, insertable: true });
                  })
                }
              />
            </div>
          </section>

          {/* Linked document context */}
          {documentId && (
            <section>
              <PanelHeading icon={FileText}>Linked Document</PanelHeading>
              <div className="rounded-xl border border-border bg-card p-3">
                {doc.isLoading ? (
                  <div className="skeleton-shimmer h-4 w-3/4 rounded" />
                ) : doc.data ? (
                  <>
                    <p className="line-clamp-2 text-xs font-medium">{doc.data.title}</p>
                    <p className="mt-0.5 text-[10px] text-muted-foreground">
                      {Math.round((doc.data.char_count ?? 0) / 1000)}k characters · grounds every AI
                      action on this note
                    </p>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="mt-1.5 h-7 px-2 text-xs text-accent"
                      onClick={() =>
                        navigate({ to: "/documents/$docId", params: { docId: documentId } })
                      }
                    >
                      Open document
                    </Button>
                  </>
                ) : (
                  <p className="text-xs text-muted-foreground">Document no longer available.</p>
                )}
              </div>
            </section>
          )}

          {/* Result preview */}
          {result && (
            <section className="animate-card-pop">
              <div className="rounded-xl border border-accent/40 bg-accent/5 p-3">
                <div className="mb-2 flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5 text-accent" />
                  <span className="text-xs font-semibold">{result.label}</span>
                  <button
                    aria-label="Dismiss result"
                    onClick={() => setResult(null)}
                    className="ml-auto rounded p-0.5 text-muted-foreground hover:text-foreground"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="max-h-72 overflow-y-auto rounded-lg bg-card/60 p-2.5 text-xs [&_pre]:text-[10px]">
                  <MessageResponse>{result.markdown}</MessageResponse>
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {result.insertable && (
                    <>
                      <Button
                        size="sm"
                        className="h-7 gap-1 text-xs"
                        onClick={() => insertResult(false)}
                      >
                        <ArrowDownToLine className="h-3 w-3" /> Insert
                      </Button>
                      {editor && !editor.state.selection.empty && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 gap-1 text-xs"
                          onClick={() => insertResult(true)}
                        >
                          <Replace className="h-3 w-3" /> Replace selection
                        </Button>
                      )}
                    </>
                  )}
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-7 gap-1 text-xs"
                    onClick={() => {
                      void navigator.clipboard.writeText(result.markdown);
                      toast.success("Copied");
                    }}
                  >
                    <Copy className="h-3 w-3" /> Copy
                  </Button>
                </div>
              </div>
            </section>
          )}
        </div>
      </ScrollArea>

      {/* Ask AI */}
      <div className="shrink-0 rounded-xl border border-border bg-card p-2 shadow-sm">
        <Textarea
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Ask AI about this note…"
          className="min-h-14 resize-none border-0 p-1.5 text-sm shadow-none focus-visible:ring-0"
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              runAsk();
            }
          }}
        />
        <div className="flex items-center justify-between pt-1">
          <span className="text-[10px] text-muted-foreground">
            {hadSelection ? "Focuses on your selection" : "Uses the whole note"}
          </span>
          <Button
            size="icon"
            className="h-7 w-7 rounded-lg"
            disabled={!question.trim() || !!busy}
            onClick={runAsk}
            aria-label="Ask AI"
          >
            {busy === "ask" ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Send className="h-3.5 w-3.5" />
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}

function PanelHeading({
  icon: Icon,
  children,
}: {
  icon: React.ComponentType<{ className?: string }>;
  children: React.ReactNode;
}) {
  return (
    <div className="mb-2 flex items-center gap-1.5 text-[10px] font-semibold tracking-widest text-muted-foreground uppercase">
      <Icon className="h-3.5 w-3.5 text-accent" />
      {children}
    </div>
  );
}

function StudyToolButton({
  icon: Icon,
  label,
  hint,
  busy,
  disabled,
  onClick,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  hint: string;
  busy: boolean;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "flex w-full items-center gap-2.5 rounded-xl border border-border bg-card p-2.5 text-left transition-all",
        "hover:-translate-y-0.5 hover:border-accent/50 hover:shadow-md",
        "disabled:pointer-events-none disabled:opacity-60",
      )}
    >
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-accent/10">
        {busy ? (
          <Loader2 className="h-4 w-4 animate-spin text-accent" />
        ) : (
          <Icon className="h-4 w-4 text-accent" />
        )}
      </span>
      <span className="min-w-0">
        <span className="block text-xs font-medium">{label}</span>
        <span className="block truncate text-[10px] text-muted-foreground">{hint}</span>
      </span>
    </button>
  );
}
