"use client";

import { useNavigate } from "@tanstack/react-router";
import { motion } from "motion/react";
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis } from "recharts";
import {
  AlertTriangle,
  CheckCircle2,
  Flame,
  Sparkles,
  Target,
  TrendingUp,
  Trophy,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCountUp } from "@/hooks/use-count-up";
import { DashboardSkeleton } from "./quiz-skeletons";
import { levelProgress } from "./gamification";
import { useQuizAnalytics } from "./use-quiz-analytics";
import type { AttemptRow } from "./use-quiz-analytics";
import { formatDistanceToNow } from "date-fns";

export function QuizDashboard({ onGenerate }: { onGenerate: () => void }) {
  const q = useQuizAnalytics();
  const navigate = useNavigate();

  if (q.isLoading) return <DashboardSkeleton />;
  const d = q.data;
  if (!d) return null;

  if (d.completed === 0) return <QuizEmptyState onGenerate={onGenerate} />;

  const lvl = levelProgress(d.game.xp);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl">Quiz Workspace</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Level {lvl.level} · {d.game.xp.toLocaleString()} XP · {d.game.study_streak}-day streak
          </p>
        </div>
        <Button size="lg" className="rounded-xl" onClick={onGenerate}>
          <Sparkles className="mr-2 h-4 w-4" /> Generate Quiz
        </Button>
      </div>

      {/* Stat tiles */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard
          icon={CheckCircle2}
          label="Completed Quizzes"
          value={d.completed}
          color="#3b82f6"
        />
        <StatCard
          icon={Trophy}
          label="Average Score"
          value={d.avgScore}
          suffix="%"
          color="#8b5cf6"
        />
        <StatCard icon={Target} label="Accuracy" value={d.avgAccuracy} suffix="%" color="#10b981" />
        <StatCard
          icon={Flame}
          label="Study Streak"
          value={d.game.study_streak}
          suffix="d"
          color="#ef4444"
        />
        <WeakestCard subject={d.weakest?.subject} accuracy={d.weakest?.accuracy} />
      </div>

      {/* Trend + recent */}
      <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
        <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
          <div className="mb-3 flex items-center justify-between">
            <div className="text-sm font-semibold">Score Trend</div>
            <div className="flex items-center gap-1 text-xs text-muted-foreground">
              <TrendingUp className="h-3.5 w-3.5" />
              {d.improvement >= 0 ? `+${d.improvement}%` : `${d.improvement}%`} recent
            </div>
          </div>
          <ResponsiveContainer width="100%" height={180}>
            <AreaChart data={d.monthly}>
              <defs>
                <linearGradient id="quizTrend" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--accent)" stopOpacity={0.4} />
                  <stop offset="100%" stopColor="var(--accent)" stopOpacity={0} />
                </linearGradient>
              </defs>
              <XAxis
                dataKey="day"
                tick={{ fontSize: 10 }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v: string) => new Date(v).getDate().toString()}
                minTickGap={24}
              />
              <Tooltip
                labelFormatter={(v) => new Date(v).toLocaleDateString()}
                formatter={(v) => [`${v ?? "—"}%`, "Score"]}
                contentStyle={{ fontSize: 12, borderRadius: 8 }}
              />
              <Area
                type="monotone"
                dataKey="score"
                stroke="var(--accent)"
                strokeWidth={2}
                fill="url(#quizTrend)"
                connectNulls
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
          <div className="mb-3 text-sm font-semibold">Recent Attempts</div>
          <div className="space-y-2">
            {d.attempts.slice(0, 5).map((a: AttemptRow) => {
              const pct = a.total ? Math.round((a.score / a.total) * 100) : 0;
              return (
                <button
                  key={a.id}
                  onClick={() =>
                    navigate({ to: "/quizzes/$quizId", params: { quizId: a.quiz_id } })
                  }
                  className="flex w-full items-center justify-between gap-3 rounded-xl border border-border p-2.5 text-left transition-colors hover:bg-muted/50"
                >
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium">{a.subject || "Quiz"}</div>
                    <div className="text-[11px] text-muted-foreground">
                      {formatDistanceToNow(new Date(a.created_at), { addSuffix: true })}
                    </div>
                  </div>
                  <span
                    className="rounded-full px-2 py-0.5 text-xs font-semibold"
                    style={{
                      backgroundColor:
                        pct >= 70 ? "#10b98120" : pct >= 40 ? "#f59e0b20" : "#ef444420",
                      color: pct >= 70 ? "#10b981" : pct >= 40 ? "#f59e0b" : "#ef4444",
                    }}
                  >
                    {pct}%
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

function StatCard({
  icon: Icon,
  label,
  value,
  suffix = "",
  color,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: number;
  suffix?: string;
  color: string;
}) {
  const v = useCountUp(value);
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="rounded-2xl border border-border bg-card p-4 shadow-sm"
    >
      <span
        className="grid h-9 w-9 place-items-center rounded-xl"
        style={{ backgroundColor: `${color}1a`, color }}
      >
        <Icon className="h-4 w-4" />
      </span>
      <div className="mt-3 font-display text-2xl leading-none">
        {Math.round(v)}
        {suffix}
      </div>
      <div className="mt-1 text-[11px] text-muted-foreground">{label}</div>
    </motion.div>
  );
}

function WeakestCard({ subject, accuracy }: { subject?: string; accuracy?: number }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="rounded-2xl border border-border bg-card p-4 shadow-sm"
    >
      <span className="grid h-9 w-9 place-items-center rounded-xl bg-amber-500/10 text-amber-600">
        <AlertTriangle className="h-4 w-4" />
      </span>
      <div className="mt-3 truncate font-display text-lg leading-none" title={subject}>
        {subject ?? "—"}
      </div>
      <div className="mt-1 text-[11px] text-muted-foreground">
        Weakest Subject{accuracy != null ? ` · ${accuracy}%` : ""}
      </div>
    </motion.div>
  );
}

function QuizEmptyState({ onGenerate }: { onGenerate: () => void }) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center justify-center py-20 text-center">
      <div className="relative">
        <span className="grid h-24 w-24 place-items-center rounded-3xl bg-accent/10">
          <Trophy className="h-12 w-12 text-accent" />
        </span>
        <span className="absolute -right-2 -top-2 grid h-9 w-9 place-items-center rounded-full bg-card shadow-md">
          <Sparkles className="h-5 w-5 text-accent" />
        </span>
      </div>
      <h2 className="mt-6 font-display text-2xl">No Quizzes Yet</h2>
      <p className="mt-2 text-sm text-muted-foreground">
        Generate an AI-powered quiz from your documents, notes, or flashcards and start mastering
        your material.
      </p>
      <Button size="lg" className="mt-6 rounded-xl" onClick={onGenerate}>
        <Sparkles className="mr-2 h-4 w-4" /> Generate Your First Quiz
      </Button>
    </div>
  );
}
