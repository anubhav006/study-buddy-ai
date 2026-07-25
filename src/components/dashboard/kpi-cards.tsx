import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { FileText, Flame, Layers, Target, TrendingDown, TrendingUp } from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { useCountUp } from "@/hooks/use-count-up";
import { cn } from "@/lib/utils";

const STORAGE_QUOTA_BYTES = 100 * 1024 * 1024; // 100 MB display quota
const BEST_STREAK_KEY = "doctutor-best-streak";

// A gentle, deterministic series that rises toward `end` — used to give each
// card a lively sparkline without inventing fake historical rows.
function sparkFromValue(end: number, seed: number, points = 8): number[] {
  const base = Math.max(end, 1);
  return Array.from({ length: points }, (_, i) => {
    const progress = i / (points - 1);
    const wave = Math.sin(seed + i * 1.1) * 0.12;
    return Math.max(0, base * (0.55 + 0.45 * progress) * (1 + wave));
  });
}

export function KpiCards() {
  const { user } = useAuth();
  const [best, setBest] = useState(0);

  const today = new Date().toISOString().slice(0, 10);
  const weekAgo = new Date(Date.now() - 7 * 86_400_000).toISOString();
  const twoWeeksAgo = new Date(Date.now() - 14 * 86_400_000).toISOString();

  const stats = useQuery({
    queryKey: ["dashboard-kpis", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const [docs, docsThisWeek, fcTotal, fcDue, profile, attempts] = await Promise.all([
        supabase.from("documents").select("file_size", { count: "exact" }),
        supabase
          .from("documents")
          .select("id", { count: "exact", head: true })
          .gte("created_at", weekAgo),
        supabase.from("flashcards").select("id", { count: "exact", head: true }),
        supabase
          .from("flashcards")
          .select("id", { count: "exact", head: true })
          .lte("due_date", today),
        supabase.from("profiles").select("study_streak").eq("id", user!.id).maybeSingle(),
        supabase
          .from("quiz_attempts")
          .select("score, total, created_at")
          .order("created_at", { ascending: false })
          .limit(50),
      ]);

      const storageBytes = (docs.data ?? []).reduce((s, d) => s + (d.file_size ?? 0), 0);

      const rows = attempts.data ?? [];
      const pct = (r: { score: number; total: number }) =>
        r.total > 0 ? (r.score / r.total) * 100 : 0;
      const avg = (arr: typeof rows) =>
        arr.length ? arr.reduce((s, r) => s + pct(r), 0) / arr.length : 0;

      const thisWeek = rows.filter((r) => r.created_at >= weekAgo);
      const prevWeek = rows.filter((r) => r.created_at >= twoWeeksAgo && r.created_at < weekAgo);
      const avgScore = rows.length ? avg(rows) : 0;
      const scoreTrend = prevWeek.length ? avg(thisWeek) - avg(prevWeek) : 0;

      return {
        docCount: docs.count ?? 0,
        docsThisWeek: docsThisWeek.count ?? 0,
        storagePct: Math.min(100, Math.round((storageBytes / STORAGE_QUOTA_BYTES) * 100)),
        fcTotal: fcTotal.count ?? 0,
        fcDue: fcDue.count ?? 0,
        streak: profile.data?.study_streak ?? 0,
        avgScore: Math.round(avgScore),
        scoreTrend: Math.round(scoreTrend),
        quizSeries: rows.slice(0, 8).reverse().map(pct),
      };
    },
  });

  const s = stats.data;
  const streak = s?.streak ?? 0;

  // Track the personal best streak locally (no column for it in the schema).
  useEffect(() => {
    if (typeof window === "undefined") return;
    const stored = Number(window.localStorage.getItem(BEST_STREAK_KEY) ?? 0);
    const next = Math.max(stored, streak);
    if (next !== stored) window.localStorage.setItem(BEST_STREAK_KEY, String(next));
    setBest(next);
  }, [streak]);

  const fcCompletion =
    s && s.fcTotal > 0 ? Math.round(((s.fcTotal - s.fcDue) / s.fcTotal) * 100) : 0;

  return (
    <TooltipProvider delayDuration={200}>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          icon={FileText}
          color="#3b82f6"
          title="Documents"
          value={s?.docCount ?? 0}
          tooltip="Total documents in your library and how much of your storage they use."
          subtitle={`+${s?.docsThisWeek ?? 0} uploaded this week`}
          series={sparkFromValue(s?.docCount ?? 0, 1)}
          footer={<LinearProgress pct={s?.storagePct ?? 0} color="#3b82f6" label="Storage used" />}
        />

        <KpiCard
          icon={Layers}
          color="#f97316"
          title="Flashcards"
          value={s?.fcTotal ?? 0}
          tooltip="Cards across all decks. The ring shows how many are reviewed vs. due today."
          subtitle={`${s?.fcDue ?? 0} due today`}
          series={sparkFromValue(s?.fcTotal ?? 0, 3)}
          corner={<CircularProgress pct={fcCompletion} color="#f97316" />}
        />

        <KpiCard
          icon={Flame}
          color="#ef4444"
          iconClassName={streak > 0 ? "animate-flame" : undefined}
          title="Study Streak"
          value={streak}
          valueSuffix={streak === 1 ? " day" : " days"}
          tooltip="Consecutive days you have studied. Review a deck each day to keep it alive."
          subtitle="Current Streak"
          series={sparkFromValue(streak, 5)}
          footer={
            <div className="text-xs font-medium text-muted-foreground">Best: {best} days</div>
          }
        />

        <KpiCard
          icon={Target}
          color="#10b981"
          title="Quiz Performance"
          value={s?.avgScore ?? 0}
          valueSuffix="%"
          tooltip="Your average score across all quiz attempts, with the change from last week."
          subtitle="Average Score"
          trend={s?.scoreTrend ?? 0}
          series={s?.quizSeries?.length ? s.quizSeries : sparkFromValue(s?.avgScore ?? 0, 7)}
          footer={<LinearProgress pct={s?.avgScore ?? 0} color="#10b981" label="Accuracy" />}
        />
      </div>
    </TooltipProvider>
  );
}

type KpiCardProps = {
  icon: React.ComponentType<{ className?: string }>;
  color: string;
  title: string;
  value: number;
  valueSuffix?: string;
  subtitle: string;
  tooltip: string;
  series: number[];
  trend?: number;
  iconClassName?: string;
  footer?: React.ReactNode;
  corner?: React.ReactNode;
};

function KpiCard({
  icon: Icon,
  color,
  title,
  value,
  valueSuffix,
  subtitle,
  tooltip,
  series,
  trend,
  iconClassName,
  footer,
  corner,
}: KpiCardProps) {
  const animated = useCountUp(value);

  return (
    <div
      className={cn(
        "group relative flex min-w-0 flex-col rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-5 xl:p-6",
        "transition-all duration-300 hover:-translate-y-1 hover:shadow-lg",
      )}
    >
      <div className="flex items-start justify-between">
        <Tooltip>
          <TooltipTrigger asChild>
            <span
              className="grid h-11 w-11 place-items-center rounded-xl transition-transform duration-300 group-hover:scale-110"
              style={{ backgroundColor: `${color}1a`, color }}
            >
              <Icon className={cn("h-5 w-5", iconClassName)} />
            </span>
          </TooltipTrigger>
          <TooltipContent className="max-w-56 text-center">{tooltip}</TooltipContent>
        </Tooltip>

        <div className="flex items-center gap-3">
          {typeof trend === "number" && trend !== 0 && <TrendBadge value={trend} />}
          {corner ?? <Sparkline data={series} color={color} />}
        </div>
      </div>

      <div className="mt-5 text-sm font-medium text-muted-foreground">{title}</div>
      <div className="mt-1 font-display text-3xl leading-none sm:text-[38px]">
        {Math.round(animated).toLocaleString()}
        {valueSuffix && <span className="text-xl text-muted-foreground sm:text-2xl">{valueSuffix}</span>}
      </div>
      <div className="mt-1 text-xs text-muted-foreground">{subtitle}</div>

      {footer && <div className="mt-4">{footer}</div>}
    </div>
  );
}

function TrendBadge({ value }: { value: number }) {
  const up = value >= 0;
  const Icon = up ? TrendingUp : TrendingDown;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-xs font-semibold",
        up ? "bg-emerald-500/10 text-emerald-600" : "bg-red-500/10 text-red-600",
      )}
    >
      <Icon className="h-3 w-3" />
      {up ? "+" : ""}
      {value}%
    </span>
  );
}

// Thin horizontal bar that eases from 0 to `pct` once mounted.
function LinearProgress({ pct, color, label }: { pct: number; color: string; label: string }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(id);
  }, []);

  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between text-[11px] text-muted-foreground">
        <span>{label}</span>
        <span>{Math.round(pct)}%</span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
        <div
          className="h-full rounded-full transition-[width] duration-700 ease-out"
          style={{ width: `${mounted ? pct : 0}%`, backgroundColor: color }}
        />
      </div>
    </div>
  );
}

// SVG ring that animates its stroke from 0 to `pct` on mount.
function CircularProgress({
  pct,
  color,
  size = 52,
}: {
  pct: number;
  color: string;
  size?: number;
}) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(id);
  }, []);

  const stroke = 5;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const offset = c * (1 - (mounted ? pct : 0) / 100);

  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="currentColor"
          strokeWidth={stroke}
          className="text-muted"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
          style={{ transition: "stroke-dashoffset 800ms ease-out" }}
        />
      </svg>
      <span className="absolute inset-0 grid place-items-center text-[11px] font-semibold">
        {Math.round(pct)}%
      </span>
    </div>
  );
}

function Sparkline({
  data,
  color,
  width = 68,
  height = 30,
}: {
  data: number[];
  color: string;
  width?: number;
  height?: number;
}) {
  const path = useMemo(() => {
    if (data.length < 2) return "";
    const max = Math.max(...data);
    const min = Math.min(...data);
    const span = max - min || 1;
    const stepX = width / (data.length - 1);
    return data
      .map((v, i) => {
        const x = i * stepX;
        const y = height - ((v - min) / span) * (height - 4) - 2;
        return `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(" ");
  }, [data, width, height]);

  return (
    <svg width={width} height={height} className="overflow-visible" aria-hidden>
      <path
        d={path}
        fill="none"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity={0.85}
      />
    </svg>
  );
}
