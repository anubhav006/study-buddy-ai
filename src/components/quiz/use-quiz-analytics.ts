"use client";

import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import type { GradedQuestion } from "@/lib/quiz-types";

const DAY = 86_400_000;
export const dayKey = (d: Date) => d.toISOString().slice(0, 10);

export type AttemptRow = {
  id: string;
  quiz_id: string;
  score: number;
  total: number;
  accuracy: number;
  correct: number;
  wrong: number;
  skipped: number;
  duration_seconds: number;
  xp_earned: number;
  subject: string | null;
  details: GradedQuestion[];
  created_at: string;
};

export type TopicStat = { topic: string; correct: number; total: number; accuracy: number };
export type DiffStat = { difficulty: string; correct: number; total: number; accuracy: number };

// Loads the user's quiz attempts and derives the metrics shared by the
// dashboard, analytics, and recommendation views.
export function useQuizAnalytics() {
  const { user } = useAuth();

  return useQuery({
    queryKey: ["quiz-dashboard", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const [attemptsRes, gameRes, quizCountRes] = await Promise.all([
        supabase
          .from("quiz_attempts")
          .select(
            "id, quiz_id, score, total, accuracy, correct, wrong, skipped, duration_seconds, xp_earned, subject, details, created_at",
          )
          .order("created_at", { ascending: false }),
        supabase
          .from("profiles")
          .select("xp, coins, study_streak")
          .eq("id", user!.id)
          .maybeSingle(),
        supabase.from("quizzes").select("id", { count: "exact", head: true }),
      ]);

      const attempts = (attemptsRes.data ?? []) as AttemptRow[];
      const game = gameRes.data ?? { xp: 0, coins: 0, study_streak: 0 };

      const completed = attempts.length;
      const avgScore = completed
        ? Math.round(
            attempts.reduce((s, a) => s + (a.total ? (a.score / a.total) * 100 : 0), 0) / completed,
          )
        : 0;
      const avgAccuracy = completed
        ? Math.round(attempts.reduce((s, a) => s + a.accuracy, 0) / completed)
        : 0;
      const totalCorrect = attempts.reduce((s, a) => s + a.correct, 0);
      const perfectQuizzes = attempts.filter((a) => a.total > 0 && a.correct === a.total).length;
      const bestAccuracy = attempts.reduce((m, a) => Math.max(m, a.accuracy), 0);

      // Topic accuracy across every graded question.
      const topicMap = new Map<string, { correct: number; total: number }>();
      const diffMap = new Map<string, { correct: number; total: number }>();
      const subjectMap = new Map<string, { correct: number; total: number }>();
      for (const a of attempts) {
        for (const g of a.details ?? []) {
          const t = topicMap.get(g.topic) ?? { correct: 0, total: 0 };
          t.total++;
          if (g.correct) t.correct++;
          topicMap.set(g.topic, t);

          const d = diffMap.get(g.difficulty) ?? { correct: 0, total: 0 };
          d.total++;
          if (g.correct) d.correct++;
          diffMap.set(g.difficulty, d);
        }
        const subj = a.subject || "General";
        const s = subjectMap.get(subj) ?? { correct: 0, total: 0 };
        s.correct += a.correct;
        s.total += a.total;
        subjectMap.set(subj, s);
      }

      const topics: TopicStat[] = [...topicMap.entries()]
        .map(([topic, v]) => ({
          topic,
          ...v,
          accuracy: v.total ? Math.round((v.correct / v.total) * 100) : 0,
        }))
        .sort((a, b) => a.accuracy - b.accuracy);

      const difficulties: DiffStat[] = ["easy", "medium", "hard"]
        .map((difficulty) => {
          const v = diffMap.get(difficulty) ?? { correct: 0, total: 0 };
          return {
            difficulty,
            ...v,
            accuracy: v.total ? Math.round((v.correct / v.total) * 100) : 0,
          };
        })
        .filter((d) => d.total > 0);

      const subjects = [...subjectMap.entries()].map(([subject, v]) => ({
        subject,
        accuracy: v.total ? Math.round((v.correct / v.total) * 100) : 0,
      }));
      const weakest = [...subjects].sort((a, b) => a.accuracy - b.accuracy)[0];

      // Score trend per day (last 30 days) for progress charts.
      const buckets = new Map<string, { sum: number; n: number }>();
      for (const a of attempts) {
        const k = a.created_at.slice(0, 10);
        const pct = a.total ? (a.score / a.total) * 100 : 0;
        const b = buckets.get(k) ?? { sum: 0, n: 0 };
        b.sum += pct;
        b.n++;
        buckets.set(k, b);
      }
      const series = (days: number) =>
        Array.from({ length: days }, (_, i) => {
          const d = dayKey(new Date(Date.now() - (days - 1 - i) * DAY));
          const b = buckets.get(d);
          return { day: d, score: b ? Math.round(b.sum / b.n) : null };
        });

      // Improvement: recent 5 attempts vs previous 5.
      const recent = attempts.slice(0, 5);
      const prev = attempts.slice(5, 10);
      const avg = (xs: AttemptRow[]) =>
        xs.length ? xs.reduce((s, a) => s + a.accuracy, 0) / xs.length : 0;
      const improvement = Math.round(avg(recent) - avg(prev));

      return {
        game,
        completed,
        quizCount: quizCountRes.count ?? 0,
        avgScore,
        avgAccuracy,
        totalCorrect,
        perfectQuizzes,
        bestAccuracy,
        topics,
        difficulties,
        subjects,
        weakest,
        weekly: series(7),
        monthly: series(30),
        improvement,
        attempts,
      };
    },
  });
}

export type QuizAnalytics = NonNullable<ReturnType<typeof useQuizAnalytics>["data"]>;
