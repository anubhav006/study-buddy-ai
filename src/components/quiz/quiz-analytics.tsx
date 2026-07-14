"use client";

import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis } from "recharts";
import { ArrowDownRight, ArrowUpRight, TrendingUp } from "lucide-react";
import { cn } from "@/lib/utils";
import { useQuizAnalytics } from "./use-quiz-analytics";
import { DashboardSkeleton } from "./quiz-skeletons";

const DIFF_COLOR: Record<string, string> = {
  easy: "#10b981",
  medium: "#f59e0b",
  hard: "#ef4444",
};

export function QuizAnalytics() {
  const q = useQuizAnalytics();
  if (q.isLoading) return <DashboardSkeleton />;
  const d = q.data;
  if (!d || d.completed === 0)
    return (
      <p className="rounded-2xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
        Complete a quiz to unlock performance analytics.
      </p>
    );

  const strong = d.topics.filter((t) => t.accuracy >= 70).slice(0, 6);
  const weak = d.topics.filter((t) => t.accuracy < 70).slice(0, 6);

  return (
    <div className="space-y-5">
      {/* Weak & strong topics */}
      <div className="grid gap-4 lg:grid-cols-2">
        <TopicCard
          title="Weak Topics"
          empty="No weak spots — great work!"
          topics={weak}
          tone="weak"
        />
        <TopicCard
          title="Strong Topics"
          empty="Keep practising to build strengths."
          topics={strong}
          tone="strong"
        />
      </div>

      {/* Topic-wise accuracy */}
      <Panel title="Topic-wise Accuracy">
        <ResponsiveContainer width="100%" height={Math.max(140, d.topics.length * 34)}>
          <BarChart data={d.topics} layout="vertical" margin={{ left: 8, right: 24 }}>
            <XAxis type="number" domain={[0, 100]} hide />
            <Tooltip
              cursor={{ fill: "transparent" }}
              formatter={(v) => [`${v}%`, "Accuracy"]}
              contentStyle={{ fontSize: 12, borderRadius: 8 }}
            />
            <Bar dataKey="accuracy" radius={[0, 6, 6, 0]} barSize={18}>
              {d.topics.map((t, i) => (
                <Cell
                  key={i}
                  fill={t.accuracy >= 70 ? "#10b981" : t.accuracy >= 40 ? "#f59e0b" : "#ef4444"}
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
        <div className="mt-2 space-y-1">
          {d.topics.map((t) => (
            <div key={t.topic} className="flex items-center justify-between text-xs">
              <span className="truncate text-muted-foreground">{t.topic}</span>
              <span className="font-medium">{t.accuracy}%</span>
            </div>
          ))}
        </div>
      </Panel>

      {/* Difficulty analysis */}
      <Panel title="Difficulty Analysis">
        <div className="grid grid-cols-3 gap-3">
          {d.difficulties.map((diff) => (
            <div key={diff.difficulty} className="rounded-xl border border-border p-3 text-center">
              <div
                className="mx-auto h-2 w-full overflow-hidden rounded-full bg-muted"
                title={`${diff.correct}/${diff.total}`}
              >
                <div
                  className="h-full rounded-full transition-all"
                  style={{
                    width: `${diff.accuracy}%`,
                    backgroundColor: DIFF_COLOR[diff.difficulty],
                  }}
                />
              </div>
              <div className="mt-2 font-display text-xl">{diff.accuracy}%</div>
              <div className="text-[11px] capitalize text-muted-foreground">{diff.difficulty}</div>
            </div>
          ))}
        </div>
      </Panel>

      {/* Weekly + monthly progress */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Weekly Progress">
          <ProgressChart data={d.weekly} />
        </Panel>
        <Panel title="Improvement Trend">
          <div className="flex h-full flex-col items-center justify-center py-6 text-center">
            <span
              className={cn(
                "grid h-14 w-14 place-items-center rounded-2xl",
                d.improvement >= 0
                  ? "bg-emerald-500/10 text-emerald-600"
                  : "bg-destructive/10 text-destructive",
              )}
            >
              {d.improvement >= 0 ? (
                <ArrowUpRight className="h-7 w-7" />
              ) : (
                <ArrowDownRight className="h-7 w-7" />
              )}
            </span>
            <div className="mt-3 font-display text-3xl">
              {d.improvement >= 0 ? "+" : ""}
              {d.improvement}%
            </div>
            <p className="mt-1 max-w-[220px] text-xs text-muted-foreground">
              Change in accuracy across your last 5 quizzes vs the previous 5.
            </p>
          </div>
        </Panel>
      </div>
    </div>
  );
}

function ProgressChart({ data }: { data: { day: string; score: number | null }[] }) {
  return (
    <ResponsiveContainer width="100%" height={150}>
      <BarChart data={data}>
        <XAxis
          dataKey="day"
          tick={{ fontSize: 10 }}
          axisLine={false}
          tickLine={false}
          tickFormatter={(v: string) =>
            new Date(v).toLocaleDateString(undefined, { weekday: "narrow" })
          }
        />
        <Tooltip
          cursor={{ fill: "transparent" }}
          labelFormatter={(v) => new Date(v).toLocaleDateString()}
          formatter={(v) => [`${v ?? "—"}%`, "Score"]}
          contentStyle={{ fontSize: 12, borderRadius: 8 }}
        />
        <Bar dataKey="score" fill="var(--accent)" radius={[4, 4, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}

function TopicCard({
  title,
  topics,
  tone,
  empty,
}: {
  title: string;
  topics: { topic: string; accuracy: number }[];
  tone: "weak" | "strong";
  empty: string;
}) {
  return (
    <Panel title={title}>
      {topics.length === 0 ? (
        <p className="py-4 text-center text-sm text-muted-foreground">{empty}</p>
      ) : (
        <div className="space-y-2">
          {topics.map((t) => (
            <div key={t.topic} className="flex items-center gap-3">
              <span
                className={cn(
                  "h-2 w-2 shrink-0 rounded-full",
                  tone === "strong" ? "bg-emerald-500" : "bg-destructive",
                )}
              />
              <span className="flex-1 truncate text-sm">{t.topic}</span>
              <span className="text-xs font-semibold text-muted-foreground">{t.accuracy}%</span>
            </div>
          ))}
        </div>
      )}
    </Panel>
  );
}

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
      <div className="mb-3 flex items-center gap-2 text-sm font-semibold">
        <TrendingUp className="h-4 w-4 text-accent" />
        {title}
      </div>
      {children}
    </div>
  );
}
