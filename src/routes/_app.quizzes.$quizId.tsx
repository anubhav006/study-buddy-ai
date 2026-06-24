import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ArrowLeft, Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { cn } from "@/lib/utils";

type Question = { question: string; options: string[]; correctIndex: number; explanation?: string };

export const Route = createFileRoute("/_app/quizzes/$quizId")({
  head: () => ({ meta: [{ title: "Quiz — StudyAI" }] }),
  component: QuizTake,
});

function QuizTake() {
  const { quizId } = Route.useParams();
  const { user } = useAuth();
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [submitted, setSubmitted] = useState(false);

  const quiz = useQuery({
    queryKey: ["quiz", quizId],
    queryFn: async () => {
      const { data, error } = await supabase.from("quizzes").select("*").eq("id", quizId).maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  if (quiz.isLoading) return <p className="text-sm text-muted-foreground">Loading…</p>;
  if (!quiz.data) return <p className="text-sm text-muted-foreground">Quiz not found.</p>;

  const questions = (quiz.data.questions as unknown as Question[]) ?? [];
  const score = questions.reduce((s, q, idx) => s + (answers[idx] === q.correctIndex ? 1 : 0), 0);

  async function submit() {
    setSubmitted(true);
    if (!user) return;
    await supabase.from("quiz_attempts").insert({
      user_id: user.id,
      quiz_id: quizId,
      score,
      total: questions.length,
      answers,
    });
  }

  return (
    <div className="space-y-6">
      <Link to="/quizzes" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-3.5 w-3.5" /> All quizzes
      </Link>
      <h1 className="font-display text-3xl">{quiz.data.title}</h1>

      {submitted && (
        <Card className="bg-accent/10 p-6">
          <div className="font-display text-2xl">Score: {score} / {questions.length}</div>
          <div className="mt-1 text-sm text-muted-foreground">{Math.round((score / questions.length) * 100)}% — review answers below.</div>
        </Card>
      )}

      <div className="space-y-4">
        {questions.map((q, idx) => (
          <Card key={idx} className="p-5">
            <div className="mb-3 font-medium">{idx + 1}. {q.question}</div>
            <div className="space-y-2">
              {q.options.map((opt, oi) => {
                const picked = answers[idx] === oi;
                const correct = submitted && oi === q.correctIndex;
                const wrong = submitted && picked && oi !== q.correctIndex;
                return (
                  <button
                    key={oi}
                    onClick={() => !submitted && setAnswers((a) => ({ ...a, [idx]: oi }))}
                    disabled={submitted}
                    className={cn(
                      "flex w-full items-center gap-3 rounded-md border px-4 py-2 text-left text-sm transition-colors",
                      picked && !submitted && "border-accent bg-accent/10",
                      correct && "border-emerald-500/60 bg-emerald-500/10",
                      wrong && "border-destructive/60 bg-destructive/10",
                      !picked && !submitted && "hover:bg-muted/50",
                    )}
                  >
                    {submitted && correct && <Check className="h-4 w-4 text-emerald-500" />}
                    {submitted && wrong && <X className="h-4 w-4 text-destructive" />}
                    <span>{opt}</span>
                  </button>
                );
              })}
            </div>
            {submitted && q.explanation && (
              <p className="mt-3 text-xs text-muted-foreground">{q.explanation}</p>
            )}
          </Card>
        ))}
      </div>

      {!submitted && (
        <Button onClick={submit} disabled={Object.keys(answers).length < questions.length} className="w-full">
          Submit
        </Button>
      )}
    </div>
  );
}
