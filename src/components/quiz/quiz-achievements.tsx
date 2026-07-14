"use client";

import { useQuery } from "@tanstack/react-query";
import { Coins, Crown, Medal } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { useCountUp } from "@/hooks/use-count-up";
import { cn } from "@/lib/utils";
import { DashboardSkeleton } from "./quiz-skeletons";
import {
  ACHIEVEMENTS,
  dailyChallenge,
  levelProgress,
  type QuizAchievementStats,
} from "./gamification";
import { useQuizAnalytics } from "./use-quiz-analytics";

const dayKey = (d: Date) => d.toISOString().slice(0, 10);

export function QuizAchievements() {
  const { user } = useAuth();
  const q = useQuizAnalytics();

  const leaderboard = useQuery({
    queryKey: ["quiz-leaderboard"],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("quiz_leaderboard", { p_limit: 10 });
      if (error) throw error;
      return (data ?? []) as {
        user_id: string;
        display_name: string;
        xp: number;
        level: number;
        is_me: boolean;
      }[];
    },
  });

  const rank = useQuery({
    queryKey: ["quiz-my-rank"],
    enabled: !!user,
    queryFn: async () => {
      const { data } = await supabase.rpc("quiz_my_rank");
      return (data?.[0] ?? null) as { rank: number; total: number; percentile: number } | null;
    },
  });

  const d = q.data;
  const xpAnim = useCountUp(d?.game.xp ?? 0);
  const coinsAnim = useCountUp(d?.game.coins ?? 0);

  if (q.isLoading) return <DashboardSkeleton />;
  if (!d) return null;

  const lvl = levelProgress(d.game.xp);

  const stats: QuizAchievementStats = {
    completed: d.completed,
    perfectQuizzes: d.perfectQuizzes,
    streak: d.game.study_streak,
    totalCorrect: d.totalCorrect,
    bestAccuracy: d.bestAccuracy,
    speedRun: d.attempts.some((a) => a.accuracy >= 90 && a.duration_seconds < a.total * 20),
  };

  const today = dayKey(new Date());
  const challenge = dailyChallenge(today);
  const ChallengeIcon = challenge.icon;
  const todaysAttempts = d.attempts.filter((a) => a.created_at.slice(0, 10) === today);
  const challengeProgress = Math.min(1, todaysAttempts.length / challenge.goal);

  return (
    <div className="space-y-5">
      {/* Level / XP / coins hero */}
      <div className="grid gap-4 sm:grid-cols-[1fr_auto]">
        <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-[11px] font-medium uppercase tracking-widest text-muted-foreground">
                Level
              </div>
              <div className="font-display text-4xl leading-none">{lvl.level}</div>
            </div>
            <div className="flex items-center gap-1.5 rounded-full bg-amber-500/10 px-3 py-1.5 text-sm font-semibold text-amber-600">
              <Coins className="h-4 w-4" />
              {Math.round(coinsAnim)}
            </div>
          </div>
          <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-accent transition-[width] duration-700 ease-out"
              style={{ width: `${lvl.pct * 100}%` }}
            />
          </div>
          <div className="mt-1.5 flex justify-between text-xs text-muted-foreground">
            <span>{Math.round(xpAnim).toLocaleString()} XP</span>
            <span>
              {lvl.intoLevel}/{lvl.span} to Level {lvl.level + 1}
            </span>
          </div>
        </div>

        {/* Daily challenge */}
        <div className="flex min-w-[220px] flex-col justify-between rounded-2xl border border-border bg-card p-5 shadow-sm">
          <div className="flex items-center gap-2">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-accent/10 text-accent">
              <ChallengeIcon className="h-4 w-4" />
            </span>
            <span className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
              Daily Challenge
            </span>
          </div>
          <div className="mt-2 text-sm font-medium">{challenge.label}</div>
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-emerald-500 transition-all"
              style={{ width: `${challengeProgress * 100}%` }}
            />
          </div>
        </div>
      </div>

      {/* Achievements grid */}
      <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
        <div className="mb-3 text-sm font-semibold">Achievements</div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {ACHIEVEMENTS.map((a) => {
            const unlocked = a.unlocked(stats);
            const Icon = a.icon;
            const prog = a.progress?.(stats) ?? (unlocked ? 1 : 0);
            return (
              <div
                key={a.id}
                className={cn(
                  "rounded-xl border p-4 text-center transition-all",
                  unlocked
                    ? "border-border bg-card shadow-sm"
                    : "border-dashed border-border bg-muted/40 opacity-70",
                )}
              >
                <span
                  className="mx-auto grid h-11 w-11 place-items-center rounded-full"
                  style={{
                    backgroundColor: unlocked ? `${a.color}1a` : "transparent",
                    color: unlocked ? a.color : "var(--muted-foreground)",
                  }}
                >
                  <Icon className="h-5 w-5" />
                </span>
                <div className="mt-2 text-xs font-medium">{a.label}</div>
                <div className="mt-0.5 text-[10px] text-muted-foreground">{a.description}</div>
                {!unlocked && prog > 0 && (
                  <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-accent"
                      style={{ width: `${prog * 100}%` }}
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Leaderboard */}
      <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <Crown className="h-4 w-4 text-amber-500" /> Leaderboard
          </div>
          {rank.data && (
            <div className="text-xs text-muted-foreground">
              You're #{rank.data.rank} of {rank.data.total} · top {100 - rank.data.percentile + 1}%
            </div>
          )}
        </div>
        <div className="space-y-1.5">
          {leaderboard.isLoading ? (
            <p className="py-4 text-center text-sm text-muted-foreground">Loading rankings…</p>
          ) : (
            (leaderboard.data ?? []).map((row, i) => (
              <div
                key={row.user_id}
                className={cn(
                  "flex items-center gap-3 rounded-xl px-3 py-2 text-sm",
                  row.is_me ? "bg-accent/10 ring-1 ring-accent/30" : "hover:bg-muted/40",
                )}
              >
                <span
                  className={cn(
                    "grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-bold",
                    i === 0
                      ? "bg-amber-400/20 text-amber-600"
                      : i === 1
                        ? "bg-slate-300/30 text-slate-500"
                        : i === 2
                          ? "bg-orange-400/20 text-orange-600"
                          : "bg-muted text-muted-foreground",
                  )}
                >
                  {i < 3 ? <Medal className="h-3.5 w-3.5" /> : i + 1}
                </span>
                <span className="flex-1 truncate font-medium">
                  {row.display_name} {row.is_me && <span className="text-accent">(You)</span>}
                </span>
                <span className="text-xs text-muted-foreground">Lv {row.level}</span>
                <span className="w-16 text-right font-semibold tabular-nums">
                  {row.xp.toLocaleString()}
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
