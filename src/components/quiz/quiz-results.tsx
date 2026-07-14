"use client";

import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { Cell, Pie, PieChart, ResponsiveContainer } from "recharts";
import { CheckCircle2, Clock, MinusCircle, XCircle, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Confetti } from "@/components/flashcards/confetti";
import { useCountUp } from "@/hooks/use-count-up";
import { badgeForAccuracy } from "./gamification";
import type { GradedQuestion } from "@/lib/quiz-types";

export function QuizResults({
  graded,
  xpEarned,
  durationSeconds,
  onReview,
  onRetake,
  onAnalytics,
}: {
  graded: GradedQuestion[];
  xpEarned: number;
  durationSeconds: number;
  onReview: () => void;
  onRetake: () => void;
  onAnalytics: () => void;
}) {
  const total = graded.length;
  const correct = graded.filter((g) => g.correct).length;
  const wrong = graded.filter((g) => !g.correct && !g.skipped).length;
  const skipped = graded.filter((g) => g.skipped).length;
  const earned = graded.reduce((s, g) => s + g.earned, 0);
  const max = graded.reduce((s, g) => s + g.points, 0);
  const accuracy = total ? Math.round((correct / total) * 100) : 0;
  const scorePct = max ? Math.round((earned / max) * 100) : 0;
  const badge = badgeForAccuracy(accuracy);
  const BadgeIcon = badge.icon;

  const scoreAnim = useCountUp(scorePct, 1200);
  const xpAnim = useCountUp(xpEarned, 1200);
  const [showConfetti, setShowConfetti] = useState(false);

  useEffect(() => {
    if (accuracy >= 70) {
      setShowConfetti(true);
      const t = setTimeout(() => setShowConfetti(false), 3200);
      return () => clearTimeout(t);
    }
  }, [accuracy]);

  const pieData = [
    { name: "Correct", value: correct, color: "#10b981" },
    { name: "Wrong", value: wrong, color: "#ef4444" },
    { name: "Skipped", value: skipped, color: "#94a3b8" },
  ].filter((d) => d.value > 0);

  return (
    <div className="mx-auto max-w-3xl">
      {showConfetti && <Confetti />}

      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.3, ease: "easeOut" }}
        className="overflow-hidden rounded-3xl border border-border bg-card shadow-lg"
      >
        {/* Hero */}
        <div className="relative border-b border-border bg-gradient-to-b from-accent/10 to-transparent p-8 text-center">
          <span
            className="mx-auto grid h-16 w-16 place-items-center rounded-2xl"
            style={{ backgroundColor: `${badge.color}1a`, color: badge.color }}
          >
            <BadgeIcon className="h-8 w-8" />
          </span>
          <h1 className="mt-3 font-display text-3xl">{badge.label}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            You scored {earned} / {max} points
          </p>

          <div className="mt-6 flex items-center justify-center gap-8">
            <div className="relative h-40 w-40">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieData.length ? pieData : [{ name: "None", value: 1, color: "#e5e7eb" }]}
                    dataKey="value"
                    innerRadius={54}
                    outerRadius={70}
                    startAngle={90}
                    endAngle={-270}
                    stroke="none"
                    paddingAngle={pieData.length > 1 ? 3 : 0}
                  >
                    {(pieData.length ? pieData : [{ color: "#e5e7eb" }]).map((d, i) => (
                      <Cell key={i} fill={d.color} />
                    ))}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
              <div className="absolute inset-0 grid place-items-center">
                <div className="text-center">
                  <div className="font-display text-3xl leading-none">{Math.round(scoreAnim)}%</div>
                  <div className="text-[10px] uppercase tracking-widest text-muted-foreground">
                    Score
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Stats grid */}
        <div className="grid grid-cols-2 gap-3 p-6 sm:grid-cols-3">
          <Stat icon={CheckCircle2} label="Correct" value={`${correct}`} color="#10b981" />
          <Stat icon={XCircle} label="Wrong" value={`${wrong}`} color="#ef4444" />
          <Stat icon={MinusCircle} label="Skipped" value={`${skipped}`} color="#94a3b8" />
          <Stat icon={Zap} label="Accuracy" value={`${accuracy}%`} color="#8b5cf6" />
          <Stat
            icon={Clock}
            label="Time Taken"
            value={`${Math.floor(durationSeconds / 60)}m ${durationSeconds % 60}s`}
            color="#f59e0b"
          />
          <Stat icon={Zap} label="XP Earned" value={`+${Math.round(xpAnim)}`} color="#06b6d4" />
        </div>

        {/* Actions */}
        <div className="flex flex-col gap-2 border-t border-border p-6 sm:flex-row">
          <Button className="flex-1" onClick={onReview}>
            Review Answers
          </Button>
          <Button variant="outline" className="flex-1" onClick={onAnalytics}>
            View Analytics
          </Button>
          <Button variant="outline" className="flex-1" onClick={onRetake}>
            Retake Quiz
          </Button>
        </div>
      </motion.div>
    </div>
  );
}

function Stat({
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
    <div className="rounded-2xl border border-border bg-card p-4 text-center shadow-sm">
      <span
        className="mx-auto grid h-9 w-9 place-items-center rounded-xl"
        style={{ backgroundColor: `${color}1a`, color }}
      >
        <Icon className="h-4 w-4" />
      </span>
      <div className="mt-2 font-display text-xl leading-none">{value}</div>
      <div className="mt-1 text-[11px] text-muted-foreground">{label}</div>
    </div>
  );
}
