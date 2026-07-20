import { useCallback, useEffect, useState } from "react";

/*
 * DocTutor — user preferences store.
 *
 * The `profiles` table only persists a couple of fields (display name, avatar),
 * so every richer preference the Settings page exposes is kept here: a single
 * JSON blob in localStorage that autosaves on every change. Appearance choices
 * (accent, font size, density) are additionally reflected onto <html> so they
 * take effect immediately and survive reloads.
 */

export type ThemeMode = "light" | "dark" | "system";
export type FontSize = "sm" | "md" | "lg";
export type Density = "comfortable" | "compact";
export type ResponseLength = "short" | "medium" | "long";
export type ExplanationStyle = "simple" | "standard" | "detailed";
export type QuizDifficulty = "easy" | "medium" | "hard" | "adaptive";
export type FlashcardStyle = "concise" | "detailed" | "qa";

export type Preferences = {
  // Profile (mirror of fields the DB doesn't store)
  username: string;
  bio: string;
  studyLevel: string;
  institution: string;
  subjects: string[];

  // Appearance
  theme: ThemeMode;
  accent: string;
  fontSize: FontSize;
  density: Density;
  sidebarCollapsed: boolean;
  language: string;

  // AI preferences
  aiModel: string;
  responseLength: ResponseLength;
  explanationStyle: ExplanationStyle;
  quizDifficulty: QuizDifficulty;
  flashcardStyle: FlashcardStyle;
  autoSummary: boolean;
  autoFlashcards: boolean;
  autoQuiz: boolean;
  smartRecommendations: boolean;

  // Study preferences
  dailyGoalMinutes: number;
  weeklyGoalMinutes: number;
  studyHoursStart: string;
  studyHoursEnd: string;
  pomodoroMinutes: number;
  examName: string;
  examDate: string;
  timezone: string;

  // Notifications
  notifStudyReminders: boolean;
  notifFlashcardReminders: boolean;
  notifQuizReminders: boolean;
  notifGoalAlerts: boolean;
  notifEmail: boolean;
  notifPush: boolean;

  // Privacy & security
  twoFactor: boolean;
  profilePublic: boolean;
  shareUsageData: boolean;
};

export const DEFAULT_PREFERENCES: Preferences = {
  username: "",
  bio: "",
  studyLevel: "undergraduate",
  institution: "",
  subjects: [],

  theme: "system",
  accent: "gold",
  fontSize: "md",
  density: "comfortable",
  sidebarCollapsed: false,
  language: "en",

  aiModel: "claude-sonnet-5",
  responseLength: "medium",
  explanationStyle: "standard",
  quizDifficulty: "adaptive",
  flashcardStyle: "concise",
  autoSummary: true,
  autoFlashcards: false,
  autoQuiz: false,
  smartRecommendations: true,

  dailyGoalMinutes: 60,
  weeklyGoalMinutes: 360,
  studyHoursStart: "18:00",
  studyHoursEnd: "21:00",
  pomodoroMinutes: 25,
  examName: "",
  examDate: "",
  timezone: "auto",

  notifStudyReminders: true,
  notifFlashcardReminders: true,
  notifQuizReminders: false,
  notifGoalAlerts: true,
  notifEmail: true,
  notifPush: false,

  twoFactor: false,
  profilePublic: false,
  shareUsageData: true,
};

const STORAGE_KEY = "doctutor-preferences";

/* ---------- option catalogues (shared by the section components) ---------- */

export const ACCENTS: { key: string; label: string; value: string }[] = [
  { key: "gold", label: "Brass", value: "oklch(0.74 0.11 70)" },
  { key: "blue", label: "Ocean", value: "oklch(0.62 0.14 250)" },
  { key: "emerald", label: "Emerald", value: "oklch(0.68 0.13 160)" },
  { key: "violet", label: "Violet", value: "oklch(0.6 0.16 300)" },
  { key: "rose", label: "Rose", value: "oklch(0.64 0.18 15)" },
  { key: "amber", label: "Amber", value: "oklch(0.8 0.13 80)" },
];

export const LANGUAGES = [
  { value: "en", label: "English" },
  { value: "es", label: "Español" },
  { value: "fr", label: "Français" },
  { value: "de", label: "Deutsch" },
  { value: "hi", label: "हिन्दी" },
  { value: "zh", label: "中文" },
  { value: "ja", label: "日本語" },
];

export const AI_MODELS = [
  { value: "claude-opus-4-8", label: "Claude Opus 4.8", hint: "Most capable" },
  { value: "claude-sonnet-5", label: "Claude Sonnet 5", hint: "Balanced (recommended)" },
  { value: "claude-haiku-4-5", label: "Claude Haiku 4.5", hint: "Fastest" },
];

export const STUDY_LEVELS = [
  { value: "high-school", label: "High School" },
  { value: "undergraduate", label: "Undergraduate" },
  { value: "postgraduate", label: "Postgraduate" },
  { value: "professional", label: "Professional" },
  { value: "lifelong", label: "Lifelong Learner" },
];

export const TIMEZONES = [
  { value: "auto", label: "Automatic (device)" },
  { value: "UTC", label: "UTC" },
  { value: "America/New_York", label: "Eastern (New York)" },
  { value: "America/Los_Angeles", label: "Pacific (Los Angeles)" },
  { value: "Europe/London", label: "London" },
  { value: "Europe/Berlin", label: "Central Europe (Berlin)" },
  { value: "Asia/Kolkata", label: "India (Kolkata)" },
  { value: "Asia/Singapore", label: "Singapore" },
  { value: "Asia/Tokyo", label: "Tokyo" },
  { value: "Australia/Sydney", label: "Sydney" },
];

export const FONT_SIZE_PX: Record<FontSize, string> = {
  sm: "15px",
  md: "16px",
  lg: "18px",
};

/* ------------------------------ persistence ------------------------------ */

function readStored(): Preferences {
  if (typeof window === "undefined") return DEFAULT_PREFERENCES;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PREFERENCES;
    const parsed = JSON.parse(raw) as Partial<Preferences>;
    // Merge so newly-added keys always have a sane default.
    return { ...DEFAULT_PREFERENCES, ...parsed };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

/** Resolve a theme mode into the concrete light/dark value, honouring the OS. */
export function resolveTheme(mode: ThemeMode): "light" | "dark" {
  if (mode === "system") {
    if (typeof window === "undefined") return "light";
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }
  return mode;
}

/** Reflect appearance choices onto the document root so they take effect app-wide. */
export function applyAppearance(prefs: Preferences) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;

  root.classList.toggle("dark", resolveTheme(prefs.theme) === "dark");

  const accent = ACCENTS.find((a) => a.key === prefs.accent) ?? ACCENTS[0];
  root.style.setProperty("--accent", accent.value);
  root.style.setProperty("--ring", accent.value);

  root.style.fontSize = FONT_SIZE_PX[prefs.fontSize] ?? FONT_SIZE_PX.md;
  root.dataset.density = prefs.density;
}

// Simple cross-component sync: components subscribe to a shared snapshot so the
// autosave in one section is reflected everywhere the hook is used.
const listeners = new Set<() => void>();
let snapshot = readStored();

function persist(next: Preferences) {
  snapshot = next;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    /* storage full or unavailable — ignore, choices stay in-memory */
  }
  applyAppearance(next);
  listeners.forEach((l) => l());
}

export function usePreferences() {
  const [prefs, setPrefs] = useState<Preferences>(snapshot);

  useEffect(() => {
    const sync = () => setPrefs(snapshot);
    listeners.add(sync);
    // Apply on first mount so a returning user's choices are restored.
    applyAppearance(snapshot);
    return () => {
      listeners.delete(sync);
    };
  }, []);

  const update = useCallback((patch: Partial<Preferences>) => {
    persist({ ...snapshot, ...patch });
  }, []);

  const reset = useCallback(() => {
    persist({ ...DEFAULT_PREFERENCES });
  }, []);

  return { prefs, update, reset };
}
