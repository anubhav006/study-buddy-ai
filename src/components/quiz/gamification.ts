// Quiz gamification: XP, levels, coins, performance badges, and achievements.
// Level curve matches the flashcards workspace and the quiz_leaderboard SQL
// (level = floor(sqrt(xp/100)) + 1) so ranks stay consistent across the app.

import {
  Award,
  Brain,
  Crown,
  Flame,
  Medal,
  Rocket,
  Sparkles,
  Star,
  Target,
  Trophy,
  Zap,
  type LucideIcon,
} from "lucide-react";

export const levelFromXp = (xp: number): number => Math.floor(Math.sqrt(Math.max(xp, 0) / 100)) + 1;

export const xpForLevel = (level: number): number => (level - 1) ** 2 * 100;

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

// XP from an attempt: base per correct answer, scaled by accuracy, with a
// bonus for high scores. Coins are a gentler currency.
export function xpForAttempt(correct: number, accuracy: number): number {
  const base = correct * 10;
  const bonus = accuracy >= 90 ? 50 : accuracy >= 75 ? 25 : accuracy >= 50 ? 10 : 0;
  return Math.round(base + bonus);
}

export function coinsForAttempt(accuracy: number): number {
  return accuracy >= 90 ? 15 : accuracy >= 75 ? 10 : accuracy >= 50 ? 5 : 2;
}

export type Badge = { label: string; color: string; icon: LucideIcon; min: number };

// Performance badge from an attempt's accuracy (%).
export const BADGES: Badge[] = [
  { label: "Legendary", color: "#f59e0b", icon: Crown, min: 95 },
  { label: "Excellent", color: "#8b5cf6", icon: Trophy, min: 85 },
  { label: "Great", color: "#3b82f6", icon: Medal, min: 70 },
  { label: "Good", color: "#10b981", icon: Star, min: 55 },
  { label: "Keep Practising", color: "#06b6d4", icon: Target, min: 0 },
];

export function badgeForAccuracy(accuracy: number): Badge {
  return BADGES.find((b) => accuracy >= b.min) ?? BADGES[BADGES.length - 1];
}

export type QuizAchievementStats = {
  completed: number;
  perfectQuizzes: number;
  streak: number;
  totalCorrect: number;
  bestAccuracy: number;
  speedRun: boolean; // finished a quiz quickly with high accuracy
};

export type Achievement = {
  id: string;
  label: string;
  description: string;
  icon: LucideIcon;
  color: string;
  unlocked: (s: QuizAchievementStats) => boolean;
  progress?: (s: QuizAchievementStats) => number;
};

export const ACHIEVEMENTS: Achievement[] = [
  {
    id: "first-quiz",
    label: "First Quiz",
    description: "Complete your first quiz.",
    icon: Sparkles,
    color: "#8b5cf6",
    unlocked: (s) => s.completed >= 1,
    progress: (s) => Math.min(1, s.completed / 1),
  },
  {
    id: "perfect",
    label: "Flawless",
    description: "Score 100% on a quiz.",
    icon: Trophy,
    color: "#f59e0b",
    unlocked: (s) => s.perfectQuizzes >= 1,
  },
  {
    id: "ten-quizzes",
    label: "Dedicated",
    description: "Complete 10 quizzes.",
    icon: Brain,
    color: "#3b82f6",
    unlocked: (s) => s.completed >= 10,
    progress: (s) => Math.min(1, s.completed / 10),
  },
  {
    id: "streak-7",
    label: "On Fire",
    description: "Keep a 7-day study streak.",
    icon: Flame,
    color: "#ef4444",
    unlocked: (s) => s.streak >= 7,
    progress: (s) => Math.min(1, s.streak / 7),
  },
  {
    id: "century",
    label: "Centurion",
    description: "Answer 100 questions correctly.",
    icon: Award,
    color: "#10b981",
    unlocked: (s) => s.totalCorrect >= 100,
    progress: (s) => Math.min(1, s.totalCorrect / 100),
  },
  {
    id: "speed",
    label: "Speed Demon",
    description: "Ace a quiz at pace.",
    icon: Rocket,
    color: "#06b6d4",
    unlocked: (s) => s.speedRun,
  },
];

// Daily challenge: a small rotating goal derived from the day so it is stable
// without server state. Uses the date string as a deterministic seed.
export type DailyChallenge = { id: string; label: string; goal: number; icon: LucideIcon };

const CHALLENGES: Omit<DailyChallenge, "id">[] = [
  { label: "Complete 2 quizzes today", goal: 2, icon: Zap },
  { label: "Answer 20 questions today", goal: 20, icon: Target },
  { label: "Score 80%+ on a quiz", goal: 1, icon: Trophy },
  { label: "Study 3 different topics", goal: 3, icon: Brain },
];

export function dailyChallenge(dateKey: string): DailyChallenge {
  let seed = 0;
  for (let i = 0; i < dateKey.length; i++) seed = (seed * 31 + dateKey.charCodeAt(i)) >>> 0;
  const c = CHALLENGES[seed % CHALLENGES.length];
  return { id: dateKey, ...c };
}
