import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, Clock, Loader2, ListChecks, Sparkles, Timer } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import { useAuth } from "@/hooks/use-auth";
import { gradeOpenAnswers } from "@/lib/quiz-ai.functions";
import { isOpenType, type GradedQuestion, type QuizQuestion } from "@/lib/quiz-types";
import { PlayerSkeleton } from "@/components/quiz/quiz-skeletons";
import { QuizPlayer } from "@/components/quiz/quiz-player";
import { QuizResults } from "@/components/quiz/quiz-results";
import { QuizReview } from "@/components/quiz/quiz-review";
import { buildGraded, prepareQuestions, useQuizSession } from "@/components/quiz/use-quiz-session";
import { coinsForAttempt, xpForAttempt } from "@/components/quiz/gamification";

export const Route = createFileRoute("/_app/quizzes/$quizId")({
  head: () => ({ meta: [{ title: "Quiz — DocTutor" }] }),
  component: QuizRunner,
});

type Phase = "intro" | "playing" | "grading" | "results" | "review";

type QuizConfig = {
  shuffleQuestions?: boolean;
  shuffleOptions?: boolean;
  examMode?: boolean;
};

function QuizRunner() {
  const { quizId } = Route.useParams();

  const quiz = useQuery({
    queryKey: ["quiz", quizId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("quizzes")
        .select("id, title, subject, questions, config, time_limit_seconds")
        .eq("id", quizId)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  if (quiz.isLoading) return <PlayerSkeleton />;
  if (!quiz.data)
    return (
      <div className="py-20 text-center">
        <p className="text-sm text-muted-foreground">Quiz not found.</p>
        <Link to="/quizzes" className="mt-3 inline-block text-sm text-accent hover:underline">
          Back to quizzes
        </Link>
      </div>
    );

  return (
    <QuizFlow
      quizId={quizId}
      title={quiz.data.title}
      subject={quiz.data.subject}
      rawQuestions={(quiz.data.questions as unknown as QuizQuestion[]) ?? []}
      config={(quiz.data.config as QuizConfig) ?? {}}
      timeLimit={quiz.data.time_limit_seconds ?? 0}
    />
  );
}

function QuizFlow({
  quizId,
  title,
  subject,
  rawQuestions,
  config,
  timeLimit,
}: {
  quizId: string;
  title: string;
  subject: string | null;
  rawQuestions: QuizQuestion[];
  config: QuizConfig;
  timeLimit: number;
}) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const gradeFn = useServerFn(gradeOpenAnswers);

  const [phase, setPhase] = useState<Phase>("intro");
  const [graded, setGraded] = useState<GradedQuestion[]>([]);
  const [xpEarned, setXpEarned] = useState(0);
  const [durationSeconds, setDurationSeconds] = useState(0);
  const [runKey, setRunKey] = useState(0);
  const startedAt = useRef<number>(0);

  // Prepared question order is fixed per run (re-shuffled on retake via runKey).
  const questions = useMemo(
    () =>
      prepareQuestions(rawQuestions, {
        shuffleQuestions: config.shuffleQuestions,
        shuffleOptions: config.shuffleOptions,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [rawQuestions, config.shuffleQuestions, config.shuffleOptions, runKey],
  );

  const session = useQuizSession(questions, config.examMode ? timeLimit : timeLimit);

  async function submit() {
    setPhase("grading");
    const duration = startedAt.current
      ? Math.round((performance.now() - startedAt.current) / 1000)
      : Math.round(session.summary.timeMs / 1000);
    setDurationSeconds(duration);

    // AI-grade open questions (short/long/case/numerical/coding).
    const openItems = questions
      .map((q, i) => ({ q, i, a: session.answers[i] }))
      .filter(({ q }) => isOpenType(q.type))
      .map(({ q, i, a }) => ({
        index: i,
        type: q.type,
        question: q.question,
        expected: q.answer ?? "",
        answer: a?.text ?? "",
      }));

    const aiGrades: Record<number, { score: number; feedback: string }> = {};
    if (openItems.length) {
      try {
        const res = await gradeFn({ data: { items: openItems } });
        for (const g of res.grades) aiGrades[g.index] = { score: g.score, feedback: g.feedback };
      } catch {
        // If grading fails, open answers default to 0 with a gentle note.
        for (const it of openItems)
          aiGrades[it.index] = { score: 0, feedback: "Couldn't auto-grade — review manually." };
        toast.error("AI grading unavailable; open answers marked for manual review.");
      }
    }

    const result = buildGraded(questions, session.answers, aiGrades);
    const correct = result.filter((g) => g.correct).length;
    const wrong = result.filter((g) => !g.correct && !g.skipped).length;
    const skipped = result.filter((g) => g.skipped).length;
    const accuracy = questions.length ? Math.round((correct / questions.length) * 100) : 0;
    const xp = xpForAttempt(correct, accuracy);
    const coins = coinsForAttempt(accuracy);

    setGraded(result);
    setXpEarned(xp);

    // Persist attempt + rewards (best-effort; UI proceeds regardless).
    if (user) {
      try {
        await supabase.from("quiz_attempts").insert({
          user_id: user.id,
          quiz_id: quizId,
          score: correct,
          total: questions.length,
          accuracy,
          correct,
          wrong,
          skipped,
          duration_seconds: duration,
          xp_earned: xp,
          subject: subject,
          mode: config.examMode ? "exam" : "practice",
          answers: session.answers as unknown as Json,
          details: result as unknown as Json,
        });
        await supabase.rpc("add_study_rewards", { p_xp: xp, p_coins: coins });
        await supabase.rpc("record_study_activity");
      } catch {
        toast.error("Couldn't save your attempt, but here are your results.");
      }
    }

    setPhase("results");
  }

  function start() {
    startedAt.current = performance.now();
    setPhase("playing");
  }

  function retake() {
    setRunKey((k) => k + 1);
    setGraded([]);
    setXpEarned(0);
    setPhase("intro");
  }

  if (phase === "intro")
    return (
      <QuizIntro
        title={title}
        subject={subject}
        count={questions.length}
        timeLimit={timeLimit}
        examMode={!!config.examMode}
        onStart={start}
      />
    );

  if (phase === "grading")
    return (
      <div className="flex flex-col items-center justify-center py-24 text-center">
        <Loader2 className="h-10 w-10 animate-spin text-accent" />
        <h2 className="mt-4 font-display text-xl">Grading your answers…</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Scoring responses and preparing your results.
        </p>
      </div>
    );

  if (phase === "results")
    return (
      <QuizResults
        graded={graded}
        xpEarned={xpEarned}
        durationSeconds={durationSeconds}
        onReview={() => setPhase("review")}
        onRetake={retake}
        onAnalytics={() => navigate({ to: "/quizzes", search: { tab: "analytics" } })}
      />
    );

  if (phase === "review")
    return (
      <QuizReview
        quizId={quizId}
        questions={questions}
        graded={graded}
        onBack={() => setPhase("results")}
      />
    );

  // playing
  return (
    <QuizPlayer
      title={title}
      questions={questions}
      timeLimitSeconds={config.examMode ? timeLimit : timeLimit}
      session={session}
      onSubmit={submit}
    />
  );
}

function QuizIntro({
  title,
  subject,
  count,
  timeLimit,
  examMode,
  onStart,
}: {
  title: string;
  subject: string | null;
  count: number;
  timeLimit: number;
  examMode: boolean;
  onStart: () => void;
}) {
  return (
    <div className="mx-auto max-w-lg">
      <Link
        to="/quizzes"
        className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> All quizzes
      </Link>
      <div className="rounded-3xl border border-border bg-card p-8 text-center shadow-lg">
        <span className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-accent/10">
          <Sparkles className="h-8 w-8 text-accent" />
        </span>
        <h1 className="mt-4 font-display text-2xl">{title}</h1>
        {subject && <p className="mt-1 text-sm text-muted-foreground">{subject}</p>}

        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
          <Meta icon={ListChecks} label="Questions" value={`${count}`} />
          <Meta
            icon={Timer}
            label="Time Limit"
            value={timeLimit ? `${Math.round(timeLimit / 60)}m` : "None"}
          />
          <Meta icon={Clock} label="Mode" value={examMode ? "Exam" : "Practice"} />
        </div>

        <Button size="lg" className="mt-8 w-full rounded-xl" onClick={onStart}>
          Start Quiz
        </Button>
        {examMode && (
          <p className="mt-3 text-xs text-muted-foreground">
            Exam mode: the timer runs and answers are revealed only at the end.
          </p>
        )}
      </div>
    </div>
  );
}

function Meta({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-xl border border-border p-3">
      <Icon className="mx-auto h-4 w-4 text-accent" />
      <div className="mt-1.5 font-display text-lg leading-none">{value}</div>
      <div className="mt-0.5 text-[10px] text-muted-foreground">{label}</div>
    </div>
  );
}
