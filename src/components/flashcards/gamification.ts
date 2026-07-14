// Lightweight gamification: XP, coins, levels, daily goal, and achievements.
// XP/coins persist on the profile via the add_study_rewards RPC; levels and
// achievements are derived from data so they stay honest.

import type { Grade } from "@/lib/srs";
import {
  Award,
  BrainCircuit,
  CalendarCheck,
  Flame,
  Sparkles,
  Trophy,
  type LucideIcon,
} from "lucide-react";

// Reward per rating. Better recall earns a little more.
export const XP_BY_GRADE: Record<Grade, number> = { again: 2, hard: 5, good: 8, easy: 10 };
export const COINS_BY_GRADE: Record<Grade, number> = { again: 0, hard: 1, good: 1, easy: 2 };

export const DAILY_GOAL = 30; // cards/day target for the progress ring

// Quadratic curve: level N needs (N-1)^2 * 100 total XP. Gentle early, steeper later.
export function levelFromXp(xp: number): number {
  return Math.floor(Math.sqrt(Math.max(xp, 0) / 100)) + 1;
}

export function xpForLevel(level: number): number {
  return (level - 1) ** 2 * 100;
}

// Progress through the current level, 0..1, plus the raw XP bounds.
export function levelProgress(xp: number) {
  const level = levelFromXp(xp);
  const floor = xpForLevel(level);
  const ceil = xpForLevel(level + 1);
  const pct = ceil > floor ? (xp - floor) / (ceil - floor) : 0;
  return {
    level,
    floor,
    ceil,
    pct: Math.max(0, Math.min(1, pct)),
    intoLevel: xp - floor,
    span: ceil - floor,
  };
}

export type AchievementStats = {
  deckCount: number;
  totalReviews: number;
  streak: number;
  masteredCards: number;
  hasPerfectQuiz: boolean;
  hasPerfectSession: boolean;
};

export type Achievement = {
  id: string;
  label: string;
  description: string;
  icon: LucideIcon;
  color: string;
  unlocked: (s: AchievementStats) => boolean;
  progress?: (s: AchievementStats) => number; // 0..1 toward unlocking
};

export const ACHIEVEMENTS: Achievement[] = [
  {
    id: "first-deck",
    label: "First Deck",
    description: "Create your first flashcard deck.",
    icon: Sparkles,
    color: "#8b5cf6",
    unlocked: (s) => s.deckCount >= 1,
    progress: (s) => Math.min(1, s.deckCount / 1),
  },
  {
    id: "century",
    label: "100 Cards Reviewed",
    description: "Review 100 flashcards in total.",
    icon: BrainCircuit,
    color: "#3b82f6",
    unlocked: (s) => s.totalReviews >= 100,
    progress: (s) => Math.min(1, s.totalReviews / 100),
  },
  {
    id: "week-streak",
    label: "7-Day Streak",
    description: "Study for 7 days in a row.",
    icon: Flame,
    color: "#ef4444",
    unlocked: (s) => s.streak >= 7,
    progress: (s) => Math.min(1, s.streak / 7),
  },
  {
    id: "quiz-master",
    label: "Quiz Master",
    description: "Score 100% on a quiz.",
    icon: Trophy,
    color: "#f59e0b",
    unlocked: (s) => s.hasPerfectQuiz,
  },
  {
    id: "memory-champion",
    label: "Memory Champion",
    description: "Master 50 cards (long review intervals).",
    icon: Award,
    color: "#10b981",
    unlocked: (s) => s.masteredCards >= 50,
    progress: (s) => Math.min(1, s.masteredCards / 50),
  },
  {
    id: "perfect-session",
    label: "Perfect Session",
    description: "Finish a session rating every card Good or Easy.",
    icon: CalendarCheck,
    color: "#06b6d4",
    unlocked: (s) => s.hasPerfectSession,
  },
];

// A card counts as "mastered" once it survives several reviews with a healthy
// interval — matches the SM-2 notion of a well-learned card.
export const MASTERY_INTERVAL_DAYS = 21;
export function isMastered(card: { interval: number; repetitions: number }): boolean {
  return card.repetitions >= 3 && card.interval >= MASTERY_INTERVAL_DAYS;
}
