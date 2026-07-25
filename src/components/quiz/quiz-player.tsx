"use client";

import { useMemo, useState } from "react";
import { motion } from "motion/react";
import {
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Flag,
  Grid3X3,
  SkipForward,
  Timer,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { Slider } from "@/components/ui/slider";
import { cn } from "@/lib/utils";
import type { QuizQuestion } from "@/lib/quiz-types";
import { useQuizSession } from "./use-quiz-session";
import { QuestionView } from "./question-view";

function fmt(sec: number): string {
  const minutes = Math.floor(sec / 60);
  const seconds = sec % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

type PaletteItem = {
  answered: boolean;
  marked?: boolean;
  flagged?: boolean;
};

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
  const [paletteOpen, setPaletteOpen] = useState(false);

  const isLast = index === questions.length - 1;
  const progress = ((index + 1) / questions.length) * 100;

  const navState = useMemo<PaletteItem[]>(
    () =>
      questions.map((question, questionIndex) => {
        const value = answers[questionIndex];
        const answered =
          question.type === "mcq" || question.type === "true_false"
            ? value?.choice != null
            : question.type === "match"
              ? Object.keys(value?.matches ?? {}).length > 0
              : (value?.text ?? "").trim().length > 0;
        return { answered, marked: value?.marked, flagged: value?.flagged };
      }),
    [questions, answers],
  );

  if (!current) return null;

  const palette = (
    <QuestionPalette
      items={navState}
      active={index}
      onSelect={(nextIndex) => {
        goTo(nextIndex);
        setPaletteOpen(false);
      }}
    />
  );

  return (
    <div className="mx-auto min-w-0 max-w-5xl">
      <div className="mb-3 flex min-w-0 items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="truncate font-display text-lg sm:text-xl">{title}</h1>
          <p className="text-xs text-muted-foreground">
            Question {index + 1} of {questions.length} | {summary.answered} answered
          </p>
        </div>
        {timeLimitSeconds > 0 && (
          <div
            className={cn(
              "flex shrink-0 items-center gap-1.5 rounded-full px-3 py-2 text-sm font-semibold tabular-nums",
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

      <div className="mb-3 h-2 w-full overflow-hidden rounded-full bg-muted">
        <div
          className="h-full rounded-full bg-accent transition-[width] duration-500 ease-out"
          style={{ width: `${progress}%` }}
        />
      </div>

      <div className="mb-3 flex items-center justify-between xl:hidden">
        <Button variant="outline" size="sm" onClick={() => setPaletteOpen(true)}>
          <Grid3X3 className="mr-2 h-4 w-4" />
          Questions
        </Button>
        <span className="text-xs text-muted-foreground">
          {summary.answered}/{questions.length} complete
        </span>
      </div>

      <div className="grid min-w-0 gap-4 xl:grid-cols-[232px_minmax(0,1fr)]">
        <aside className="hidden xl:block">
          <div className="sticky top-24 rounded-2xl border border-border bg-card p-3 shadow-sm">
            <div className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Question palette
            </div>
            {palette}
          </div>
        </aside>

        <main className="min-w-0">
          <motion.div
            key={current.id}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, ease: "easeOut" }}
            className="min-w-0 rounded-2xl border border-border bg-card p-4 shadow-lg sm:p-6 lg:p-8"
          >
            <div className="mb-4 flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-muted px-2.5 py-1 text-[11px] font-medium capitalize text-muted-foreground">
                {current.type.replace(/_/g, " ")}
              </span>
              <span className="rounded-full bg-muted px-2.5 py-1 text-[11px] font-medium capitalize text-muted-foreground">
                {current.difficulty}
              </span>
              <span className="rounded-full bg-accent/10 px-2.5 py-1 text-[11px] font-medium text-accent">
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

            <div className="mt-6 rounded-2xl border border-border bg-muted/30 p-4">
              <div className="mb-3 flex items-center justify-between text-xs">
                <span className="font-medium text-muted-foreground">How confident are you?</span>
                <span className="font-semibold text-accent">{answer.confidence}%</span>
              </div>
              <Slider
                min={0}
                max={100}
                step={5}
                value={[answer.confidence]}
                onValueChange={([value]) => setConfidence(value)}
              />
            </div>
          </motion.div>

          <div className="mobile-safe-bottom sticky bottom-0 z-20 -mx-3 mt-3 border-t border-border bg-background/95 px-3 py-3 backdrop-blur sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:px-0 sm:py-0">
            <div className="touch-scroll flex gap-2 overflow-x-auto pb-2 sm:flex-wrap sm:overflow-visible">
              <Button
                variant={answer.marked ? "default" : "outline"}
                size="sm"
                onClick={toggleMark}
                className="shrink-0"
              >
                <Bookmark className="mr-1.5 h-4 w-4" /> Review
              </Button>
              <Button
                variant={answer.flagged ? "destructive" : "outline"}
                size="sm"
                onClick={toggleFlag}
                className="shrink-0"
              >
                <Flag className="mr-1.5 h-4 w-4" /> Flag
              </Button>
              <Button variant="ghost" size="sm" onClick={skip} className="shrink-0">
                <SkipForward className="mr-1.5 h-4 w-4" /> Skip
              </Button>
            </div>

            <div className="grid grid-cols-2 gap-2 sm:ml-auto sm:flex sm:justify-end">
              <Button variant="outline" onClick={prev} disabled={index === 0}>
                <ChevronLeft className="mr-1 h-4 w-4" /> Previous
              </Button>
              {isLast ? (
                <Button onClick={onSubmit}>Submit Quiz</Button>
              ) : (
                <Button onClick={next}>
                  Next <ChevronRight className="ml-1 h-4 w-4" />
                </Button>
              )}
            </div>
          </div>
        </main>
      </div>

      <Sheet open={paletteOpen} onOpenChange={setPaletteOpen}>
        <SheetContent side="left" className="w-[min(92vw,360px)] max-w-none">
          <SheetTitle className="font-display">Questions</SheetTitle>
          <p className="mb-4 text-sm text-muted-foreground">
            Jump to any question and review your progress.
          </p>
          {palette}
        </SheetContent>
      </Sheet>
    </div>
  );
}

function QuestionPalette({
  items,
  active,
  onSelect,
}: {
  items: PaletteItem[];
  active: number;
  onSelect: (index: number) => void;
}) {
  return (
    <div className="grid grid-cols-5 gap-2 xl:grid-cols-4">
      {items.map((item, itemIndex) => (
        <button
          key={itemIndex}
          type="button"
          onClick={() => onSelect(itemIndex)}
          aria-label={`Question ${itemIndex + 1}`}
          aria-current={itemIndex === active ? "step" : undefined}
          className={cn(
            "relative grid aspect-square min-h-11 min-w-11 place-items-center rounded-lg border text-xs font-medium transition-all",
            itemIndex === active
              ? "border-accent bg-accent text-accent-foreground shadow-sm"
              : item.answered
                ? "border-accent/40 bg-accent/10 text-foreground"
                : "border-border bg-card text-muted-foreground hover:border-accent/40",
          )}
        >
          {itemIndex + 1}
          {item.marked && (
            <span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full bg-amber-500" />
          )}
          {item.flagged && (
            <span className="absolute -bottom-1 -right-1 h-2.5 w-2.5 rounded-full bg-destructive" />
          )}
        </button>
      ))}
    </div>
  );
}
