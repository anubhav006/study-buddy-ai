"use client";

import { useNavigate } from "@tanstack/react-router";
import { Download, Eye, RotateCcw, Trophy } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { formatDistanceToNow } from "date-fns";
import { ListSkeleton } from "./quiz-skeletons";
import { useQuizAnalytics } from "./use-quiz-analytics";
import type { AttemptRow } from "./use-quiz-analytics";

export function QuizHistory({ onGenerate }: { onGenerate: () => void }) {
  const q = useQuizAnalytics();
  const navigate = useNavigate();

  if (q.isLoading) return <ListSkeleton rows={5} />;
  const attempts = q.data?.attempts ?? [];

  if (!attempts.length)
    return (
      <div className="rounded-2xl border border-dashed border-border p-12 text-center">
        <Trophy className="mx-auto h-10 w-10 text-muted-foreground" />
        <h3 className="mt-4 font-display text-xl">No history yet</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          Your completed quizzes will appear here.
        </p>
        <Button className="mt-5 rounded-xl" onClick={onGenerate}>
          Generate a Quiz
        </Button>
      </div>
    );

  function download(a: AttemptRow) {
    const report = {
      generatedAt: new Date().toISOString(),
      subject: a.subject,
      score: `${a.score}/${a.total}`,
      accuracy: `${a.accuracy}%`,
      duration_seconds: a.duration_seconds,
      xp_earned: a.xp_earned,
      questions: a.details,
    };
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `quiz-report-${a.id.slice(0, 8)}.json`;
    link.click();
    URL.revokeObjectURL(url);
    toast.success("Report downloaded");
  }

  return (
    <div className="space-y-3">
      {attempts.map((a) => {
        const pct = a.total ? Math.round((a.score / a.total) * 100) : 0;
        const color = pct >= 70 ? "#10b981" : pct >= 40 ? "#f59e0b" : "#ef4444";
        return (
          <div
            key={a.id}
            className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex items-center gap-3">
              <span
                className="grid h-12 w-12 shrink-0 place-items-center rounded-xl font-display text-sm font-semibold"
                style={{ backgroundColor: `${color}1a`, color }}
              >
                {pct}%
              </span>
              <div className="min-w-0">
                <div className="truncate font-medium">{a.subject || "Quiz"}</div>
                <div className="text-xs text-muted-foreground">
                  {a.score}/{a.total} · {a.accuracy}% accuracy ·{" "}
                  {Math.floor(a.duration_seconds / 60)}m {a.duration_seconds % 60}s ·{" "}
                  {formatDistanceToNow(new Date(a.created_at), { addSuffix: true })}
                </div>
              </div>
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => navigate({ to: "/quizzes/$quizId", params: { quizId: a.quiz_id } })}
              >
                <Eye className="mr-1.5 h-4 w-4" /> Review
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => navigate({ to: "/quizzes/$quizId", params: { quizId: a.quiz_id } })}
              >
                <RotateCcw className="mr-1.5 h-4 w-4" /> Retake
              </Button>
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={() => download(a)}
                title="Download report"
              >
                <Download className="h-4 w-4" />
              </Button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
