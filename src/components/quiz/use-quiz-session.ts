import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { GradedQuestion, QuizQuestion, UserAnswer } from "@/lib/quiz-types";
import { isOpenType } from "@/lib/quiz-types";

function emptyAnswer(): UserAnswer {
  return {
    choice: null,
    text: "",
    matches: {},
    confidence: 50,
    timeMs: 0,
    marked: false,
    flagged: false,
    skipped: false,
  };
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Applies question/option shuffling once, keeping the correct option in sync.
export function prepareQuestions(
  questions: QuizQuestion[],
  opts: { shuffleQuestions?: boolean; shuffleOptions?: boolean },
): QuizQuestion[] {
  let list = opts.shuffleQuestions ? shuffle(questions) : [...questions];
  if (opts.shuffleOptions) {
    list = list.map((q) => {
      if (!q.options || q.correctIndex == null || q.type === "true_false") return q;
      const correct = q.options[q.correctIndex];
      const options = shuffle(q.options);
      return { ...q, options, correctIndex: options.indexOf(correct) };
    });
  }
  return list;
}

// Grade a single non-open question locally (exact/normalized comparison).
export function gradeClosed(q: QuizQuestion, a: UserAnswer): { earned: number; correct: boolean } {
  const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");
  if (q.type === "mcq" || q.type === "true_false") {
    const correct = a.choice != null && a.choice === q.correctIndex;
    return { earned: correct ? q.points : 0, correct };
  }
  if (q.type === "fill_blank") {
    const correct = !!a.text && norm(a.text) === norm(q.answer ?? "");
    return { earned: correct ? q.points : 0, correct };
  }
  if (q.type === "match") {
    const pairs = q.pairs ?? [];
    if (!pairs.length) return { earned: 0, correct: false };
    // matches maps leftIndex -> chosen rightIndex; correct when they align.
    const hits = pairs.reduce((n, _p, i) => n + (a.matches[i] === i ? 1 : 0), 0);
    const frac = hits / pairs.length;
    return { earned: Math.round(q.points * frac), correct: frac === 1 };
  }
  return { earned: 0, correct: false };
}

export type SessionSummary = {
  total: number;
  answered: number;
  remaining: number;
  correct: number;
  accuracy: number;
  timeMs: number;
};

// Runtime state for one quiz run: navigation, per-question answers, timers,
// review/flag/skip flags, and an optional overall countdown.
export function useQuizSession(questions: QuizQuestion[], timeLimitSeconds: number) {
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<UserAnswer[]>(() => questions.map(emptyAnswer));
  const [finished, setFinished] = useState(false);
  const [remainingSec, setRemainingSec] = useState(timeLimitSeconds || 0);
  const enteredAt = useRef<number>(performance.now());

  const current = questions[index] ?? null;
  const answer = answers[index] ?? emptyAnswer();

  // Countdown timer (only when a limit is set and the run is active).
  useEffect(() => {
    if (!timeLimitSeconds || finished) return;
    const id = setInterval(() => {
      setRemainingSec((s) => {
        if (s <= 1) {
          clearInterval(id);
          setFinished(true);
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [timeLimitSeconds, finished]);

  // Record dwell time when leaving a question.
  const stampTime = useCallback((i: number) => {
    const now = performance.now();
    const dt = Math.round(now - enteredAt.current);
    enteredAt.current = now;
    setAnswers((prev) => {
      const next = [...prev];
      if (next[i]) next[i] = { ...next[i], timeMs: next[i].timeMs + dt };
      return next;
    });
  }, []);

  const goTo = useCallback(
    (to: number) => {
      const clamped = Math.max(0, Math.min(to, questions.length - 1));
      stampTime(index);
      setIndex(clamped);
    },
    [index, questions.length, stampTime],
  );

  const next = useCallback(() => goTo(index + 1), [goTo, index]);
  const prev = useCallback(() => goTo(index - 1), [goTo, index]);

  const patch = useCallback(
    (p: Partial<UserAnswer>) =>
      setAnswers((prev) => {
        const nx = [...prev];
        nx[index] = { ...nx[index], ...p };
        return nx;
      }),
    [index],
  );

  const setChoice = useCallback((c: number) => patch({ choice: c, skipped: false }), [patch]);
  const setText = useCallback((t: string) => patch({ text: t, skipped: false }), [patch]);
  const setMatch = useCallback(
    (left: number, right: number) =>
      setAnswers((prev) => {
        const nx = [...prev];
        nx[index] = {
          ...nx[index],
          matches: { ...nx[index].matches, [left]: right },
          skipped: false,
        };
        return nx;
      }),
    [index],
  );
  const setConfidence = useCallback((v: number) => patch({ confidence: v }), [patch]);
  const toggleMark = useCallback(() => patch({ marked: !answer.marked }), [patch, answer.marked]);
  const toggleFlag = useCallback(
    () => patch({ flagged: !answer.flagged }),
    [patch, answer.flagged],
  );
  const skip = useCallback(() => {
    patch({ skipped: true });
    goTo(index + 1);
  }, [patch, goTo, index]);

  const finish = useCallback(() => {
    stampTime(index);
    setFinished(true);
  }, [index, stampTime]);

  // Which questions have any answer supplied.
  const answeredCount = useMemo(
    () =>
      answers.filter((a, i) => {
        const q = questions[i];
        if (!q) return false;
        if (q.type === "mcq" || q.type === "true_false") return a.choice != null;
        if (q.type === "match") return Object.keys(a.matches).length > 0;
        return a.text.trim().length > 0;
      }).length,
    [answers, questions],
  );

  const summary: SessionSummary = useMemo(() => {
    const total = questions.length;
    let correct = 0;
    let timeMs = 0;
    answers.forEach((a, i) => {
      timeMs += a.timeMs;
      const q = questions[i];
      if (q && !isOpenType(q.type)) {
        if (gradeClosed(q, a).correct) correct++;
      }
    });
    return {
      total,
      answered: answeredCount,
      remaining: total - answeredCount,
      correct,
      accuracy: total ? Math.round((correct / total) * 100) : 0,
      timeMs,
    };
  }, [answers, questions, answeredCount]);

  return {
    index,
    current,
    answer,
    answers,
    finished,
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
    finish,
    summary,
  };
}

// Builds the persisted per-question breakdown, merging local grading with any
// AI grades for open questions (keyed by question index).
export function buildGraded(
  questions: QuizQuestion[],
  answers: UserAnswer[],
  aiGrades: Record<number, { score: number; feedback: string }>,
): GradedQuestion[] {
  return questions.map((q, i) => {
    const a = answers[i] ?? emptyAnswer();
    const yourAnswer = describeAnswer(q, a);
    const correctAnswer =
      q.type === "match"
        ? (q.pairs ?? []).map((p) => `${p.left} → ${p.right}`).join("; ")
        : (q.answer ?? q.options?.[q.correctIndex ?? 0] ?? "");

    if (isOpenType(q.type)) {
      const g = aiGrades[i];
      const score = g?.score ?? 0;
      const earned = Math.round(q.points * score);
      return {
        questionId: q.id,
        type: q.type,
        topic: q.topic,
        difficulty: q.difficulty,
        points: q.points,
        earned,
        correct: score >= 0.999,
        partial: score > 0 && score < 0.999,
        skipped: a.skipped || !a.text.trim(),
        confidence: a.confidence,
        timeMs: a.timeMs,
        yourAnswer,
        correctAnswer,
        feedback: g?.feedback,
      };
    }

    const { earned, correct } = gradeClosed(q, a);
    const skipped =
      a.skipped ||
      (q.type === "match"
        ? Object.keys(a.matches).length === 0
        : q.type === "fill_blank"
          ? !a.text.trim()
          : a.choice == null);
    return {
      questionId: q.id,
      type: q.type,
      topic: q.topic,
      difficulty: q.difficulty,
      points: q.points,
      earned,
      correct,
      partial: earned > 0 && earned < q.points,
      skipped,
      confidence: a.confidence,
      timeMs: a.timeMs,
      yourAnswer,
      correctAnswer,
    };
  });
}

export function describeAnswer(q: QuizQuestion, a: UserAnswer): string {
  if (q.type === "mcq" || q.type === "true_false") {
    return a.choice != null ? (q.options?.[a.choice] ?? "—") : "(skipped)";
  }
  if (q.type === "match") {
    const pairs = q.pairs ?? [];
    const parts = pairs.map((p, i) => {
      const chosen = a.matches[i];
      return `${p.left} → ${chosen != null ? (pairs[chosen]?.right ?? "?") : "?"}`;
    });
    return parts.join("; ") || "(skipped)";
  }
  return a.text.trim() || "(skipped)";
}
