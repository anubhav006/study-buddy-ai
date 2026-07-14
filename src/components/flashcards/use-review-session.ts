import { useCallback, useMemo, useRef, useState } from "react";
import type { Grade } from "@/lib/srs";

export type SessionCard = {
  id: string;
  front: string;
  back: string;
  interval: number;
  ease_factor: number;
  repetitions: number;
  due_date: string;
  is_bookmarked: boolean;
  created_at: string;
};

export type StudyMode =
  | "spaced"
  | "classic"
  | "rapid"
  | "exam"
  | "timed"
  | "random"
  | "weak"
  | "favorites";

export const STUDY_MODES: { value: StudyMode; label: string; hint: string }[] = [
  {
    value: "spaced",
    label: "Spaced Repetition",
    hint: "Only cards due today (updates your schedule)",
  },
  { value: "classic", label: "Classic Review", hint: "Every card in the deck, in order" },
  { value: "rapid", label: "Rapid Review", hint: "Fast front-to-back skim" },
  { value: "exam", label: "Exam Mode", hint: "Shuffled, answer before revealing" },
  { value: "timed", label: "Timed Challenge", hint: "Beat the clock on each card" },
  { value: "random", label: "Random Cards", hint: "Whole deck, shuffled" },
  { value: "weak", label: "Weak Topics", hint: "Cards you find hardest" },
  { value: "favorites", label: "Favorites Only", hint: "Cards you bookmarked" },
];

const WEAK_EASE = 2.0;

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Builds the ordered review queue for a mode from the deck's full card set.
export function buildQueue(cards: SessionCard[], mode: StudyMode, today: string): SessionCard[] {
  const byCreated = [...cards].sort((a, b) => a.created_at.localeCompare(b.created_at));
  switch (mode) {
    case "spaced":
      return byCreated.filter((c) => c.due_date <= today);
    case "weak":
      return byCreated
        .filter((c) => c.ease_factor < WEAK_EASE)
        .sort((a, b) => a.ease_factor - b.ease_factor);
    case "favorites":
      return byCreated.filter((c) => c.is_bookmarked);
    case "random":
    case "exam":
      return shuffle(byCreated);
    case "classic":
    case "rapid":
    case "timed":
    default:
      return byCreated;
  }
}

// Modes whose ratings feed back into the SM-2 schedule + due dates.
export function modeUpdatesSchedule(mode: StudyMode): boolean {
  return mode === "spaced" || mode === "classic" || mode === "weak";
}

type RatingLog = { grade: Grade; ms: number };

// Live snapshot shared with the stats panel while a run is in progress.
export type SessionSummary = {
  mode: StudyMode;
  total: number;
  reviewed: number;
  remaining: number;
  accuracy: number;
  avgMs: number;
  studyMs: number;
};

// Runtime state for one study run: position, flip, timings, accuracy.
export function useReviewSession(queue: SessionCard[]) {
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [log, setLog] = useState<RatingLog[]>([]);
  const revealAt = useRef<number | null>(null);

  const current = queue[index] ?? null;
  const done = queue.length > 0 && index >= queue.length;

  const flip = useCallback(() => {
    setFlipped((f) => {
      if (!f) revealAt.current = performance.now();
      return !f;
    });
  }, []);

  const reveal = useCallback(() => {
    setFlipped(true);
    revealAt.current = performance.now();
  }, []);

  const goTo = useCallback((next: number) => {
    setIndex(next);
    setFlipped(false);
    revealAt.current = null;
  }, []);

  const next = useCallback(
    () => goTo(Math.min(index + 1, queue.length)),
    [goTo, index, queue.length],
  );
  const prev = useCallback(() => goTo(Math.max(index - 1, 0)), [goTo, index]);

  // Records a rating and advances. Returns the measured response time (ms).
  const rate = useCallback(
    (grade: Grade) => {
      const ms = revealAt.current ? Math.round(performance.now() - revealAt.current) : 0;
      setLog((l) => [...l, { grade, ms }]);
      goTo(index + 1);
      return ms;
    },
    [goTo, index],
  );

  const reset = useCallback(() => {
    setIndex(0);
    setFlipped(false);
    setLog([]);
    revealAt.current = null;
  }, []);

  const stats = useMemo(() => {
    const reviewed = log.length;
    const correct = log.filter((r) => r.grade === "good" || r.grade === "easy").length;
    const totalMs = log.reduce((s, r) => s + r.ms, 0);
    const perfect = reviewed > 0 && correct === reviewed;
    return {
      reviewed,
      correct,
      accuracy: reviewed ? Math.round((correct / reviewed) * 100) : 0,
      avgMs: reviewed ? Math.round(totalMs / reviewed) : 0,
      totalMs,
      perfect,
    };
  }, [log]);

  return { index, flipped, current, done, flip, reveal, next, prev, rate, reset, goTo, stats, log };
}
