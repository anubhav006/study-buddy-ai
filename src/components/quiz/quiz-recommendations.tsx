"use client";

import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import {
  BookOpen,
  Loader2,
  MessageCircle,
  NotebookPen,
  RotateCcw,
  Sparkles,
  Target,
} from "lucide-react";
import { toast } from "sonner";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { MessageResponse } from "@/components/ai-elements/message";
import { notesFromWeakTopics } from "@/lib/quiz-ai.functions";
import { useQuizAnalytics } from "./use-quiz-analytics";

// AI-driven next steps derived from the user's weak topics and history.
export function QuizRecommendations({ onGenerate }: { onGenerate: () => void }) {
  const q = useQuizAnalytics();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const notesFn = useServerFn(notesFromWeakTopics);
  const [notes, setNotes] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const d = q.data;
  if (!d || d.completed === 0) return null;

  const weakTopics = d.topics.filter((t) => t.accuracy < 70).map((t) => t.topic);
  const lastQuizId = d.attempts[0]?.quiz_id;

  async function genNotes() {
    if (!weakTopics.length || !lastQuizId) {
      toast.info("Take a quiz first to get tailored notes.");
      return;
    }
    setBusy(true);
    setNotes("");
    try {
      const res = await notesFn({ data: { quizId: lastQuizId, topics: weakTopics.slice(0, 8) } });
      setNotes(res.text);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't generate notes");
      setNotes(null);
    } finally {
      setBusy(false);
    }
  }

  const recs = [
    {
      icon: Target,
      color: "#ef4444",
      title: "Study Weak Topics",
      desc: weakTopics.length
        ? weakTopics.slice(0, 3).join(", ")
        : "You're strong across the board!",
      action: onGenerate,
      cta: "Practice",
    },
    {
      icon: NotebookPen,
      color: "#8b5cf6",
      title: "Generate Notes",
      desc: "AI study notes for your weak topics.",
      action: genNotes,
      cta: "Generate",
    },
    {
      icon: BookOpen,
      color: "#3b82f6",
      title: "Create Flashcards",
      desc: "Turn missed questions into flashcards.",
      action: () =>
        lastQuizId && navigate({ to: "/quizzes/$quizId", params: { quizId: lastQuizId } }),
      cta: "Review",
    },
    {
      icon: RotateCcw,
      color: "#10b981",
      title: "Retake Quiz",
      desc: "Reinforce with another attempt.",
      action: () =>
        lastQuizId && navigate({ to: "/quizzes/$quizId", params: { quizId: lastQuizId } }),
      cta: "Retake",
    },
    {
      icon: MessageCircle,
      color: "#f59e0b",
      title: "Ask AI Tutor",
      desc: "Get help on tricky concepts.",
      action: () => navigate({ to: "/documents" }),
      cta: "Ask",
    },
  ];

  return (
    <>
      <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
        <div className="mb-4 flex items-center gap-2 text-sm font-semibold">
          <Sparkles className="h-4 w-4 text-accent" /> AI Recommendations
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {recs.map((r) => {
            const Icon = r.icon;
            return (
              <div
                key={r.title}
                className="flex flex-col rounded-xl border border-border p-4 transition-all hover:-translate-y-0.5 hover:shadow-md"
              >
                <span
                  className="grid h-9 w-9 place-items-center rounded-xl"
                  style={{ backgroundColor: `${r.color}1a`, color: r.color }}
                >
                  {busy && r.title === "Generate Notes" ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Icon className="h-4 w-4" />
                  )}
                </span>
                <div className="mt-3 text-sm font-medium">{r.title}</div>
                <p className="mt-1 flex-1 text-xs text-muted-foreground">{r.desc}</p>
                <button
                  onClick={r.action}
                  className="mt-3 self-start rounded-full bg-accent/10 px-3 py-1 text-xs font-semibold text-accent transition-colors hover:bg-accent/20"
                >
                  {r.cta}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      <Sheet open={notes != null} onOpenChange={(v) => !v && setNotes(null)}>
        <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-lg">
          <SheetHeader>
            <SheetTitle className="flex items-center gap-2 font-display">
              <NotebookPen className="h-4 w-4 text-accent" /> Study Notes
            </SheetTitle>
          </SheetHeader>
          <div className="mt-4 text-sm">
            {busy && !notes ? (
              <div className="flex items-center gap-2 text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" /> Writing notes…
              </div>
            ) : (
              <MessageResponse>{notes ?? ""}</MessageResponse>
            )}
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
