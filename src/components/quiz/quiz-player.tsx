"use client";

import { useMemo } from "react";
import { motion } from "motion/react";
import { Bookmark, ChevronLeft, ChevronRight, Flag, SkipForward, Timer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { cn } from "@/lib/utils";
import type { QuizQuestion } from "@/lib/quiz-types";
import { useQuizSession } from "./use-quiz-session";
import { QuestionView } from "./question-view";

function fmt(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function QuizPlayer({
  title,
  questions,
  timeLimitSeconds,
  session,
  onSubmit,
}: {
  title: string;
  questions: QuizQuestion[];
  timeLimitSeconds: number;
  session: ReturnType<typeof useQuizSession>;
  onSubmit: () => void;
}) {
  const {
    index,
    current,
    answer,
    answers,
    remainingSec,
    goTo,
    next,
    prev,
    setChoice,
    setText,
    setMatch,
    setConfidence,
    toggleMark,
    toggleFlag,
    skip,
    summary,
  } = session;

  const isLast = index === questions.length - 1;
  const progress = ((index + 1) / questions.length) * 100;

  const navState = useMemo(
    () =>
      questions.map((q, i) => {
        const a = answers[i];
        const answered =
          q.type === "mcq" || q.type === "true_false"
            ? a?.choice != null
            : q.type === "match"
              ? Object.keys(a?.matches ?? {}).length > 0
              : (a?.text ?? "").trim().length > 0;
        return { answered, marked: a?.marked, flagged: a?.flagged };
      }),
    [questions, answers],
  );

  if (!current) return null;

  return (
    <div className="mx-auto max-w-3xl">
      {/* Header: title + timer */}
      <div className="mb-3 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="truncate font-display text-lg">{title}</h1>
          <p className="text-xs text-muted-foreground">
            Question {index + 1} of {questions.length} · {summary.answered} answered
          </p>
        </div>
        {timeLimitSeconds > 0 && (
          <div
            className={cn(
              "flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold tabular-nums",
              remainingSec <= 30
                ? "bg-destructive/10 text-destructive"
                : "bg-accent/10 text-accent",
            )}
          >
            <Timer className="h-4 w-4" />
            {fmt(remainingSec)}
          </div>
        )}
      </div>

      {/* Progress bar */}
      <div className="mb-4 h-2 w-full overflow-hidden rounded-full bg-muted">
        <div
          className="h-full rounded-full bg-accent transition-[width] duration-500 ease-out"
          style={{ width: `${progress}%` }}
        />
      </div>

      {/* Question navigation grid */}
      <div className="mb-4 flex flex-wrap gap-1.5">
        {navState.map((n, i) => (
          <button
            key={i}
            onClick={() => goTo(i)}
            title={`Question ${i + 1}`}
            className={cn(
              "relative grid h-8 w-8 place-items-center rounded-lg border text-xs font-medium transition-all",
              i === index
                ? "border-accent bg-accent text-accent-foreground shadow-sm"
                : n.answered
                  ? "border-accent/40 bg-accent/10 text-foreground"
                  : "border-border bg-card text-muted-foreground hover:border-accent/40",
            )}
          >
            {i + 1}
            {n.marked && (
              <span className="absolute -right-1 -top-1 h-2 w-2 rounded-full bg-amber-500" />
            )}
            {n.flagged && (
              <span className="absolute -bottom-1 -right-1 h-2 w-2 rounded-full bg-destructive" />
            )}
          </button>
        ))}
      </div>

      {/* Question card */}
      <motion.div
        key={current.id}
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25, ease: "easeOut" }}
        className="rounded-3xl border border-border bg-card p-6 shadow-lg sm:p-8"
      >
        <div className="mb-4 flex items-center gap-2">
          <span className="rounded-full bg-muted px-2.5 py-0.5 text-[11px] font-medium capitalize text-muted-foreground">
            {current.type.replace(/_/g, " ")}
          </span>
          <span className="rounded-full bg-muted px-2.5 py-0.5 text-[11px] font-medium capitalize text-muted-foreground">
            {current.difficulty}
          </span>
          <span className="rounded-full bg-accent/10 px-2.5 py-0.5 text-[11px] font-medium text-accent">
            {current.points} pts
          </span>
        </div>

        <QuestionView
          question={current}
          answer={answer}
          onChoice={setChoice}
          onText={setText}
          onMatch={setMatch}
        />

        {/* Confidence slider */}
        <div className="mt-6 rounded-2xl border border-border bg-muted/30 p-4">
          <div className="mb-2 flex items-center justify-between text-xs">
            <span className="font-medium text-muted-foreground">How confident are you?</span>
            <span className="font-semibold text-accent">{answer.confidence}%</span>
          </div>
          <Slider
            min={0}
            max={100}
            step={5}
            value={[answer.confidence]}
            onValueChange={([v]) => setConfidence(v)}
          />
        </div>
      </motion.div>

      {/* Action strip */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-2">
          <Button variant={answer.marked ? "default" : "outline"} size="sm" onClick={toggleMark}>
            <Bookmark className="mr-1.5 h-4 w-4" /> Review
          </Button>
          <Button
            variant={answer.flagged ? "destructive" : "outline"}
            size="sm"
            onClick={toggleFlag}
          >
            <Flag className="mr-1.5 h-4 w-4" /> Flag
          </Button>
          <Button variant="ghost" size="sm" onClick={skip}>
            <SkipForward className="mr-1.5 h-4 w-4" /> Skip
          </Button>
        </div>

        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={prev} disabled={index === 0}>
            <ChevronLeft className="mr-1 h-4 w-4" /> Prev
          </Button>
          {isLast ? (
            <Button size="sm" onClick={onSubmit}>
              Submit Quiz
            </Button>
          ) : (
            <Button size="sm" onClick={next}>
              Next <ChevronRight className="ml-1 h-4 w-4" />
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
