"use client";

import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Area, AreaChart, Bar, BarChart, ResponsiveContainer, Tooltip, XAxis } from "recharts";
import { Clock, Coins, Gauge, Layers3, Target, Timer, TrendingUp } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { useCountUp } from "@/hooks/use-count-up";
import { cn } from "@/lib/utils";
import {
  ACHIEVEMENTS,
  DAILY_GOAL,
  isMastered,
  levelProgress,
  type AchievementStats,
} from "./gamification";
import type { SessionSummary } from "./use-review-session";

const DAY = 86_400_000;
const dayKey = (d: Date) => d.toISOString().slice(0, 10);

export function StudyStats({ session }: { session: SessionSummary | null }) {
  const { user } = useAuth();
  const today = dayKey(new Date());

  const game = useQuery({
    queryKey: ["gamification", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data } = await supabase
        .from("profiles")
        .select("xp, coins, study_streak")
        .eq("id", user!.id)
        .maybeSingle();
      return data ?? { xp: 0, coins: 0, study_streak: 0 };
    },
  });

  const stats = useQuery({
    queryKey: ["study-stats", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const since = new Date(Date.now() - 33 * DAY).toISOString();
      const [reviews, cards, upcoming, deckCount, attempts] = await Promise.all([
        supabase
          .from("card_reviews")
          .select("grade, response_ms, reviewed_at")
          .gte("reviewed_at", since),
        supabase.from("flashcards").select("interval, repetitions"),
        supabase.from("flashcards").select("due_date").gte("due_date", today),
        supabase.from("flashcard_decks").select("id", { count: "exact", head: true }),
        supabase.from("quiz_attempts").select("score, total"),
      ]);

      const revs = reviews.data ?? [];
      const todays = revs.filter((r) => r.reviewed_at.slice(0, 10) === today);
      const correctToday = todays.filter((r) => r.grade >= 4).length;
      const msToday = todays.reduce((s, r) => s + (r.response_ms ?? 0), 0);
      const answered = todays.filter((r) => r.response_ms != null);

      // Reviews per day for the last 7 and last 30 days.
      const buckets: Record<string, number> = {};
      for (const r of revs) {
        const k = r.reviewed_at.slice(0, 10);
        buckets[k] = (buckets[k] ?? 0) + 1;
      }
      const series = (days: number) =>
        Array.from({ length: days }, (_, i) => {
          const d = new Date(Date.now() - (days - 1 - i) * DAY);
          return { day: dayKey(d), count: buckets[dayKey(d)] ?? 0 };
        });

      // Upcoming due counts for the next 14 days.
      const dueBy: Record<string, number> = {};
      for (const c of upcoming.data ?? []) dueBy[c.due_date] = (dueBy[c.due_date] ?? 0) + 1;
      const calendar = Array.from({ length: 14 }, (_, i) => {
        const d = new Date(Date.now() + i * DAY);
        return { date: d, count: dueBy[dayKey(d)] ?? 0 };
      });

      const allCards = cards.data ?? [];
      const mastered = allCards.filter(isMastered).length;

      return {
        reviewedToday: todays.length,
        accuracyToday: todays.length ? Math.round((correctToday / todays.length) * 100) : 0,
        studyMinutesToday: Math.round(msToday / 60000),
        avgMs: answered.length ? Math.round(msToday / answered.length) : 0,
        totalReviews: revs.length, // window-limited; achievement threshold is generous
        masteredCards: mastered,
        totalCards: allCards.length,
        masteryPct: allCards.length ? Math.round((mastered / allCards.length) * 100) : 0,
        weekly: series(7),
        monthly: series(30),
        calendar,
        deckCount: deckCount.count ?? 0,
        hasPerfectQuiz: (attempts.data ?? []).some((a) => a.total > 0 && a.score === a.total),
      };
    },
  });

  const s = stats.data;
  const g = game.data;
  const lvl = levelProgress(g?.xp ?? 0);
  const xpAnim = useCountUp(g?.xp ?? 0);
  const coinsAnim = useCountUp(g?.coins ?? 0);

  // Live values prefer the in-progress session, then fall back to today's totals.
  const remaining = session?.remaining ?? 0;
  const accuracy = session && session.reviewed > 0 ? session.accuracy : (s?.accuracyToday ?? 0);
  const avgMs = session && session.reviewed > 0 ? session.avgMs : (s?.avgMs ?? 0);

  const achieveStats: AchievementStats = {
    deckCount: s?.deckCount ?? 0,
    totalReviews: s?.totalReviews ?? 0,
    streak: g?.study_streak ?? 0,
    masteredCards: s?.masteredCards ?? 0,
    hasPerfectQuiz: s?.hasPerfectQuiz ?? false,
    hasPerfectSession: !!session && session.reviewed >= 3 && session.accuracy === 100,
  };

  return (
    <div className="flex h-full flex-col gap-5 overflow-y-auto pr-1">
      {/* Level / XP / coins */}
      <div className="rounded-2xl border border-border bg-card p-4 shadow-sm">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-[11px] font-medium uppercase tracking-widest text-muted-foreground">
              Level
            </div>
            <div className="font-display text-3xl leading-none">{lvl.level}</div>
          </div>
          <div className="flex items-center gap-1.5 rounded-full bg-amber-500/10 px-2.5 py-1 text-sm font-semibold text-amber-600">
            <Coins className="h-4 w-4" />
            {Math.round(coinsAnim)}
          </div>
        </div>
        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-accent transition-[width] duration-700 ease-out"
            style={{ width: `${lvl.pct * 100}%` }}
          />
        </div>
        <div className="mt-1 flex justify-between text-[11px] text-muted-foreground">
          <span>{Math.round(xpAnim).toLocaleString()} XP</span>
          <span>
            {lvl.intoLevel}/{lvl.span} to L{lvl.level + 1}
          </span>
        </div>
      </div>

      {/* Daily goal ring */}
      <div className="flex items-center gap-4 rounded-2xl border border-border bg-card p-4 shadow-sm">
        <Ring pct={Math.min(100, ((s?.reviewedToday ?? 0) / DAILY_GOAL) * 100)} />
        <div>
          <div className="text-sm font-medium">Daily Goal</div>
          <div className="text-xs text-muted-foreground">
            {s?.reviewedToday ?? 0} / {DAILY_GOAL} cards today
          </div>
          <div className="mt-1 text-[11px] text-accent">
            {(s?.reviewedToday ?? 0) >= DAILY_GOAL ? "Goal reached — nice!" : "Keep going!"}
          </div>
        </div>
      </div>

      {/* Stat tiles */}
      <div className="grid grid-cols-2 gap-2">
        <Tile
          icon={Layers3}
          label="Reviewed Today"
          value={`${s?.reviewedToday ?? 0}`}
          color="#3b82f6"
        />
        <Tile icon={Timer} label="Remaining" value={`${remaining}`} color="#8b5cf6" />
        <Tile icon={Target} label="Accuracy" value={`${accuracy}%`} color="#10b981" />
        <Tile
          icon={Clock}
          label="Study Time"
          value={`${s?.studyMinutesToday ?? 0}m`}
          color="#f59e0b"
        />
        <Tile icon={Gauge} label="Mastery" value={`${s?.masteryPct ?? 0}%`} color="#ec4899" />
        <Tile
          icon={TrendingUp}
          label="Avg Response"
          value={avgMs ? `${(avgMs / 1000).toFixed(1)}s` : "—"}
          color="#06b6d4"
        />
      </div>

      {/* Weekly chart */}
      <ChartCard title="Weekly Progress">
        <ResponsiveContainer width="100%" height={90}>
          <BarChart data={s?.weekly ?? []}>
            <XAxis
              dataKey="day"
              tickFormatter={(d: string) =>
                new Date(d).toLocaleDateString(undefined, { weekday: "narrow" })
              }
              tick={{ fontSize: 10 }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              cursor={{ fill: "transparent" }}
              labelFormatter={(d) =>
                new Date(d).toLocaleDateString(undefined, { weekday: "short" })
              }
              contentStyle={{ fontSize: 12, borderRadius: 8 }}
            />
            <Bar dataKey="count" fill="var(--accent)" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>

      {/* Monthly chart */}
      <ChartCard title="Monthly Progress">
        <ResponsiveContainer width="100%" height={80}>
          <AreaChart data={s?.monthly ?? []}>
            <defs>
              <linearGradient id="fcMonthly" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--accent)" stopOpacity={0.5} />
                <stop offset="100%" stopColor="var(--accent)" stopOpacity={0} />
              </linearGradient>
            </defs>
            <Tooltip
              labelFormatter={(d) => new Date(d).toLocaleDateString()}
              contentStyle={{ fontSize: 12, borderRadius: 8 }}
            />
            <Area
              type="monotone"
              dataKey="count"
              stroke="var(--accent)"
              strokeWidth={2}
              fill="url(#fcMonthly)"
            />
          </AreaChart>
        </ResponsiveContainer>
      </ChartCard>

      {/* Upcoming reviews */}
      <ChartCard title="Upcoming Reviews">
        <div className="grid grid-cols-7 gap-1">
          {(s?.calendar ?? []).map((c, i) => (
            <div
              key={i}
              title={`${c.count} due ${c.date.toLocaleDateString()}`}
              className={cn(
                "flex aspect-square items-center justify-center rounded-md text-[10px] font-medium",
                c.count === 0
                  ? "bg-muted text-muted-foreground"
                  : c.count < 5
                    ? "bg-accent/30 text-foreground"
                    : "bg-accent text-accent-foreground",
              )}
            >
              {c.date.getDate()}
            </div>
          ))}
        </div>
      </ChartCard>

      {/* Achievements */}
      <ChartCard title="Achievements">
        <div className="grid grid-cols-3 gap-2">
          {ACHIEVEMENTS.map((a) => {
            const unlocked = a.unlocked(achieveStats);
            const Icon = a.icon;
            return (
              <div
                key={a.id}
                title={`${a.label} — ${a.description}`}
                className={cn(
                  "flex flex-col items-center gap-1 rounded-xl border p-2 text-center transition-all",
                  unlocked
                    ? "border-border bg-card shadow-sm"
                    : "border-dashed border-border bg-muted/40 opacity-60",
                )}
              >
                <span
                  className="grid h-8 w-8 place-items-center rounded-full"
                  style={{
                    backgroundColor: unlocked ? `${a.color}1a` : "transparent",
                    color: unlocked ? a.color : "var(--muted-foreground)",
                  }}
                >
                  <Icon className="h-4 w-4" />
                </span>
                <span className="text-[9px] leading-tight text-muted-foreground">{a.label}</span>
              </div>
            );
          })}
        </div>
      </ChartCard>

      {/* Leaderboard stub */}
      <div className="rounded-2xl border border-dashed border-border p-4 text-center">
        <div className="text-sm font-medium">Leaderboard</div>
        <p className="mt-1 text-[11px] text-muted-foreground">
          Compete with friends — coming soon.
        </p>
      </div>
    </div>
  );
}

function Tile({
  icon: Icon,
  label,
  value,
  color,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
  color: string;
}) {
  return (
    <div className="rounded-xl border border-border bg-card p-3 shadow-sm">
      <span
        className="grid h-7 w-7 place-items-center rounded-lg"
        style={{ backgroundColor: `${color}1a`, color }}
      >
        <Icon className="h-3.5 w-3.5" />
      </span>
      <div className="mt-2 font-display text-lg leading-none">{value}</div>
      <div className="mt-0.5 text-[10px] text-muted-foreground">{label}</div>
    </div>
  );
}

function ChartCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-4 shadow-sm">
      <div className="mb-2 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
        {title}
      </div>
      {children}
    </div>
  );
}

function Ring({ pct, size = 56 }: { pct: number; size?: number }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(id);
  }, []);
  const stroke = 6;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const offset = c * (1 - (mounted ? pct : 0) / 100);
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={stroke}
          className="stroke-muted"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--accent)"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
          style={{ transition: "stroke-dashoffset 800ms ease-out" }}
        />
      </svg>
      <span className="absolute inset-0 grid place-items-center text-xs font-semibold">
        {Math.round(pct)}%
      </span>
    </div>
  );
}
