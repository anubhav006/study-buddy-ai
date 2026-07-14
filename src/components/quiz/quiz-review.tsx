"use client";

import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import {
  BookOpen,
  Check,
  ChevronRight,
  Lightbulb,
  Loader2,
  MessageCircleQuestion,
  Sparkles,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { MessageResponse } from "@/components/ai-elements/message";
import { cn } from "@/lib/utils";
import type { GradedQuestion, QuizQuestion } from "@/lib/quiz-types";
import {
  askAiAboutQuestion,
  explainAnswer,
  flashcardsFromQuestions,
} from "@/lib/quiz-ai.functions";

export function QuizReview({
  quizId,
  questions,
  graded,
  onBack,
}: {
  quizId: string;
  questions: QuizQuestion[];
  graded: GradedQuestion[];
  onBack: () => void;
}) {
  const [filter, setFilter] = useState<"all" | "wrong" | "marked">("all");
  const [ai, setAi] = useState<{ title: string; text: string } | null>(null);
  const [aiBusy, setAiBusy] = useState(false);
  const [askQ, setAskQ] = useState("");
  const [askFor, setAskFor] = useState<string | null>(null);

  const navigate = useNavigate();
  const qc = useQueryClient();
  const explainFn = useServerFn(explainAnswer);
  const askFn = useServerFn(askAiAboutQuestion);
  const cardsFn = useServerFn(flashcardsFromQuestions);

  const rows = graded
    .map((g, i) => ({ g, q: questions.find((q) => q.id === g.questionId) ?? questions[i], i }))
    .filter(({ g }) =>
      filter === "wrong" ? !g.correct : filter === "marked" ? g.confidence < 50 : true,
    );

  async function explain(g: GradedQuestion, mode: "explain" | "why_wrong" | "deeper") {
    setAiBusy(true);
    setAi({ title: "AI Explanation", text: "" });
    try {
      const res = await explainFn({
        data: { quizId, questionId: g.questionId, mode, yourAnswer: g.yourAnswer },
      });
      setAi({ title: "AI Explanation", text: res.text });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't explain");
      setAi(null);
    } finally {
      setAiBusy(false);
    }
  }

  async function ask(g: GradedQuestion) {
    if (!askQ.trim()) return;
    setAiBusy(true);
    setAi({ title: "AI Tutor", text: "" });
    try {
      const res = await askFn({ data: { quizId, questionId: g.questionId, prompt: askQ } });
      setAi({ title: "AI Tutor", text: res.text });
      setAskFor(null);
      setAskQ("");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't answer");
      setAi(null);
    } finally {
      setAiBusy(false);
    }
  }

  async function makeCard(g: GradedQuestion) {
    try {
      const res = await cardsFn({ data: { quizId, questionIds: [g.questionId] } });
      qc.invalidateQueries({ queryKey: ["decks"] });
      toast.success("Flashcard created", {
        action: {
          label: "Open",
          onClick: () => navigate({ to: "/flashcards", search: { deck: res.deckId } }),
        },
      });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't create flashcard");
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex items-center justify-between gap-3">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ChevronRight className="h-4 w-4 rotate-180" /> Back to results
        </button>
        <div className="flex gap-1 rounded-lg border border-border bg-card p-1">
          {(["all", "wrong", "marked"] as const).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={cn(
                "rounded-md px-3 py-1 text-xs font-medium capitalize transition-colors",
                filter === f
                  ? "bg-accent text-accent-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {f === "marked" ? "Low confidence" : f}
            </button>
          ))}
        </div>
      </div>

      {rows.map(({ g, q }) => (
        <div key={g.questionId} className="rounded-2xl border border-border bg-card p-5 shadow-sm">
          <div className="mb-3 flex items-start justify-between gap-3">
            <div className="font-medium">
              <MessageResponse>{q.question}</MessageResponse>
            </div>
            <span
              className={cn(
                "flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold",
                g.correct
                  ? "bg-emerald-500/10 text-emerald-600"
                  : g.partial
                    ? "bg-amber-500/10 text-amber-600"
                    : "bg-destructive/10 text-destructive",
              )}
            >
              {g.correct ? <Check className="h-3.5 w-3.5" /> : <X className="h-3.5 w-3.5" />}
              {g.earned}/{g.points}
            </span>
          </div>

          {/* Your answer vs correct */}
          <div className="grid gap-2 sm:grid-cols-2">
            <div
              className={cn(
                "rounded-xl border p-3 text-sm",
                g.correct
                  ? "border-emerald-500/40 bg-emerald-500/5"
                  : "border-destructive/40 bg-destructive/5",
              )}
            >
              <div className="mb-1 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
                Your answer
              </div>
              {g.yourAnswer}
            </div>
            <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/5 p-3 text-sm">
              <div className="mb-1 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
                Correct answer
              </div>
              {g.correctAnswer}
            </div>
          </div>

          {g.feedback && (
            <p className="mt-2 rounded-xl bg-muted/40 p-3 text-sm text-muted-foreground">
              {g.feedback}
            </p>
          )}

          {q.explanation && (
            <details className="mt-2 rounded-xl bg-muted/30 p-3 text-sm">
              <summary className="cursor-pointer font-medium">Explanation</summary>
              <div className="mt-2 text-muted-foreground">
                <MessageResponse>{q.explanation}</MessageResponse>
              </div>
            </details>
          )}

          {q.reference && (
            <div className="mt-2 border-l-2 border-accent/40 pl-3 text-xs italic text-muted-foreground">
              PDF reference: “{q.reference}”
            </div>
          )}

          <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
            <span className="rounded-full bg-muted px-2 py-0.5">Topic: {g.topic}</span>
            <span className="rounded-full bg-muted px-2 py-0.5">Confidence: {g.confidence}%</span>
          </div>

          {/* AI actions */}
          <div className="mt-3 flex flex-wrap gap-1.5">
            <ActionBtn
              icon={Lightbulb}
              label="AI Explanation"
              onClick={() => explain(g, "explain")}
            />
            {!g.correct && (
              <ActionBtn
                icon={Sparkles}
                label="Why wrong?"
                onClick={() => explain(g, "why_wrong")}
              />
            )}
            <ActionBtn icon={BookOpen} label="Generate Flashcard" onClick={() => makeCard(g)} />
            <ActionBtn
              icon={MessageCircleQuestion}
              label="Ask AI"
              onClick={() => setAskFor(askFor === g.questionId ? null : g.questionId)}
            />
          </div>

          {askFor === g.questionId && (
            <div className="mt-2 flex gap-2">
              <Input
                value={askQ}
                onChange={(e) => setAskQ(e.target.value)}
                placeholder="Ask about this question…"
                onKeyDown={(e) => e.key === "Enter" && ask(g)}
              />
              <Button size="sm" onClick={() => ask(g)} disabled={aiBusy}>
                {aiBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Ask"}
              </Button>
            </div>
          )}
        </div>
      ))}

      <Sheet open={!!ai} onOpenChange={(v) => !v && setAi(null)}>
        <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-md">
          <SheetHeader>
            <SheetTitle className="flex items-center gap-2 font-display">
              <Sparkles className="h-4 w-4 text-accent" /> {ai?.title}
            </SheetTitle>
          </SheetHeader>
          <div className="mt-4 text-sm">
            {aiBusy && !ai?.text ? (
              <div className="flex items-center gap-2 text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" /> Thinking…
              </div>
            ) : (
              <MessageResponse>{ai?.text ?? ""}</MessageResponse>
            )}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}

function ActionBtn({
  icon: Icon,
  label,
  onClick,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 text-xs font-medium text-muted-foreground transition-all hover:-translate-y-0.5 hover:border-accent/50 hover:text-foreground"
    >
      <Icon className="h-3.5 w-3.5" /> {label}
    </button>
  );
}
