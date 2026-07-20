import {
  BarChart3,
  BookOpen,
  Brain,
  FileText,
  Flame,
  Layers,
  MessagesSquare,
  Network,
  Sparkles,
} from "lucide-react";
import { cn } from "@/lib/utils";

/*
 * CSS-drawn product screens used in the hero mockup and the interactive
 * showcase. Purely decorative — every screen is aria-hidden and built from
 * theme tokens so it matches the real dashboard in light & dark mode.
 */

function Dot({ className }: { className?: string }) {
  return <span className={cn("h-2.5 w-2.5 rounded-full", className)} />;
}

function WindowChrome({ title }: { title: string }) {
  return (
    <div className="flex items-center gap-2 border-b border-border/60 px-4 py-2.5">
      <div className="flex gap-1.5">
        <Dot className="bg-destructive/70" />
        <Dot className="bg-accent/80" />
        <Dot className="bg-emerald-500/70" />
      </div>
      <span className="ml-2 truncate text-[11px] font-medium text-muted-foreground">{title}</span>
    </div>
  );
}

function Bar({ w, className }: { w: string; className?: string }) {
  return <div className={cn("h-2 rounded-full bg-muted", className)} style={{ width: w }} />;
}

export function DashboardScreen() {
  return (
    <div
      aria-hidden
      className="flex h-full flex-col overflow-hidden rounded-2xl border border-border/60 bg-card text-left shadow-2xl"
    >
      <WindowChrome title="doctutor.app/dashboard" />
      <div className="flex flex-1 min-h-0">
        <div className="hidden w-36 shrink-0 flex-col gap-1.5 border-r border-border/60 bg-muted/40 p-3 sm:flex">
          {[
            { icon: BookOpen, label: "Dashboard", active: true },
            { icon: FileText, label: "Documents" },
            { icon: MessagesSquare, label: "AI Chat" },
            { icon: Layers, label: "Flashcards" },
            { icon: Brain, label: "Quizzes" },
            { icon: BarChart3, label: "Analytics" },
          ].map((item) => (
            <div
              key={item.label}
              className={cn(
                "flex items-center gap-2 rounded-lg px-2 py-1.5 text-[11px]",
                item.active ? "bg-primary text-primary-foreground" : "text-muted-foreground",
              )}
            >
              <item.icon className="h-3 w-3" />
              {item.label}
            </div>
          ))}
        </div>
        <div className="flex-1 space-y-3 p-4">
          <div className="flex items-center justify-between">
            <div className="space-y-1.5">
              <Bar w="120px" className="bg-foreground/20" />
              <Bar w="80px" />
            </div>
            <div className="flex items-center gap-1 rounded-full bg-accent/15 px-2.5 py-1 text-[11px] font-semibold text-accent">
              <Flame className="h-3 w-3" /> 12 day streak
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2.5">
            {["87%", "24", "156"].map((v, i) => (
              <div key={i} className="rounded-xl border border-border/60 bg-background p-3">
                <p className="text-lg font-bold">{v}</p>
                <Bar w="70%" className="mt-1.5 h-1.5" />
              </div>
            ))}
          </div>
          <div className="rounded-xl border border-border/60 bg-background p-3">
            <div className="mb-2 flex items-center justify-between">
              <Bar w="90px" className="bg-foreground/20" />
              <Bar w="40px" className="h-1.5" />
            </div>
            <div className="flex h-16 items-end gap-1.5">
              {[35, 55, 40, 70, 60, 85, 75, 95, 65, 80, 90, 100].map((h, i) => (
                <div
                  key={i}
                  className="flex-1 rounded-t bg-gradient-to-t from-primary/60 to-accent/80"
                  style={{ height: `${h}%` }}
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function ChatScreen() {
  return (
    <div
      aria-hidden
      className="flex h-full flex-col overflow-hidden rounded-2xl border border-border/60 bg-card text-left shadow-2xl"
    >
      <WindowChrome title="AI Chat — biology-notes.pdf" />
      <div className="flex-1 space-y-3 p-4">
        <div className="ml-auto max-w-[75%] rounded-2xl rounded-br-sm bg-primary px-3.5 py-2.5 text-[11px] leading-relaxed text-primary-foreground">
          Explain photosynthesis like I'm preparing for an exam.
        </div>
        <div className="flex max-w-[85%] gap-2">
          <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-accent/20">
            <Sparkles className="h-3 w-3 text-accent" />
          </span>
          <div className="space-y-1.5 rounded-2xl rounded-bl-sm border border-border/60 bg-background px-3.5 py-2.5">
            <Bar w="180px" className="bg-foreground/20" />
            <Bar w="200px" />
            <Bar w="150px" />
            <div className="skeleton-shimmer h-2 w-24 rounded-full" />
          </div>
        </div>
        <div className="mt-auto" />
      </div>
      <div className="border-t border-border/60 p-3">
        <div className="flex items-center gap-2 rounded-xl border border-border/60 bg-background px-3 py-2">
          <span className="text-[11px] text-muted-foreground">
            Ask anything about your document…
          </span>
          <span className="ml-auto grid h-5 w-5 place-items-center rounded-md bg-primary">
            <Sparkles className="h-2.5 w-2.5 text-primary-foreground" />
          </span>
        </div>
      </div>
    </div>
  );
}

export function FlashcardsScreen() {
  return (
    <div
      aria-hidden
      className="flex h-full flex-col overflow-hidden rounded-2xl border border-border/60 bg-card text-left shadow-2xl"
    >
      <WindowChrome title="Flashcards — Cell Biology deck" />
      <div className="relative flex flex-1 items-center justify-center p-6">
        <div className="absolute h-36 w-56 -rotate-6 rounded-2xl border border-border/60 bg-muted/60" />
        <div className="absolute h-36 w-56 rotate-3 rounded-2xl border border-border/60 bg-muted" />
        <div className="relative flex h-36 w-56 flex-col items-center justify-center gap-2 rounded-2xl border border-accent/40 bg-background p-4 shadow-lg">
          <span className="rounded-full bg-accent/15 px-2 py-0.5 text-[10px] font-semibold text-accent">
            Question 4 / 20
          </span>
          <Bar w="140px" className="bg-foreground/25" />
          <Bar w="110px" />
          <span className="mt-1 text-[10px] text-muted-foreground">Tap to flip</span>
        </div>
      </div>
      <div className="flex justify-center gap-2 border-t border-border/60 p-3">
        {["Again", "Hard", "Good", "Easy"].map((l, i) => (
          <span
            key={l}
            className={cn(
              "rounded-lg px-3 py-1 text-[10px] font-medium",
              i === 2
                ? "bg-primary text-primary-foreground"
                : "border border-border/60 text-muted-foreground",
            )}
          >
            {l}
          </span>
        ))}
      </div>
    </div>
  );
}

export function QuizScreen() {
  return (
    <div
      aria-hidden
      className="flex h-full flex-col overflow-hidden rounded-2xl border border-border/60 bg-card text-left shadow-2xl"
    >
      <WindowChrome title="Quiz — Chapter 3 practice" />
      <div className="flex-1 space-y-3 p-4">
        <div className="flex items-center justify-between">
          <Bar w="140px" className="bg-foreground/25" />
          <span className="text-[10px] font-semibold text-muted-foreground">7 / 10</span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-muted">
          <div className="h-full w-[70%] rounded-full bg-gradient-to-r from-primary to-accent" />
        </div>
        <div className="space-y-2 pt-1">
          {[
            { label: "Mitochondria", state: "correct" },
            { label: "Ribosome", state: "idle" },
            { label: "Golgi apparatus", state: "idle" },
            { label: "Nucleus", state: "idle" },
          ].map((o) => (
            <div
              key={o.label}
              className={cn(
                "flex items-center gap-2 rounded-xl border px-3 py-2 text-[11px]",
                o.state === "correct"
                  ? "border-emerald-500/50 bg-emerald-500/10 font-semibold text-emerald-600 dark:text-emerald-400"
                  : "border-border/60 text-muted-foreground",
              )}
            >
              <span
                className={cn(
                  "h-3 w-3 rounded-full border",
                  o.state === "correct" ? "border-emerald-500 bg-emerald-500" : "border-border",
                )}
              />
              {o.label}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function NotesScreen() {
  return (
    <div
      aria-hidden
      className="flex h-full flex-col overflow-hidden rounded-2xl border border-border/60 bg-card text-left shadow-2xl"
    >
      <WindowChrome title="Smart Notes — Photosynthesis" />
      <div className="flex-1 space-y-3 p-5">
        <div className="flex items-center gap-2">
          <span className="rounded-md bg-accent/15 px-2 py-0.5 text-[10px] font-semibold text-accent">
            AI generated
          </span>
          <span className="text-[10px] text-muted-foreground">2 min read</span>
        </div>
        <Bar w="60%" className="h-3 bg-foreground/25" />
        <div className="space-y-2 pt-1">
          <Bar w="100%" />
          <Bar w="92%" />
          <Bar w="97%" />
        </div>
        <div className="rounded-xl border-l-4 border-accent bg-accent/10 p-3">
          <Bar w="80%" className="bg-accent/40" />
          <Bar w="55%" className="mt-1.5 bg-accent/30" />
        </div>
        <div className="space-y-2">
          <Bar w="95%" />
          <Bar w="70%" />
        </div>
      </div>
    </div>
  );
}

export function MindMapScreen() {
  return (
    <div
      aria-hidden
      className="flex h-full flex-col overflow-hidden rounded-2xl border border-border/60 bg-card text-left shadow-2xl"
    >
      <WindowChrome title="Mind Map — Cell Biology" />
      <div className="relative flex-1 p-4">
        <svg
          className="absolute inset-0 h-full w-full"
          viewBox="0 0 400 220"
          preserveAspectRatio="none"
        >
          {[
            "M200,110 C150,110 130,50 90,45",
            "M200,110 C150,110 130,175 90,180",
            "M200,110 C255,110 275,45 315,40",
            "M200,110 C255,110 275,175 315,180",
            "M200,110 C260,110 280,110 320,110",
          ].map((d, i) => (
            <path
              key={i}
              d={d}
              fill="none"
              stroke="var(--gold)"
              strokeOpacity="0.5"
              strokeWidth="1.5"
              strokeDasharray="4 4"
            />
          ))}
        </svg>
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-xl bg-primary px-4 py-2 text-[11px] font-semibold text-primary-foreground shadow-lg">
          <Network className="mr-1 inline h-3 w-3" /> Cell Biology
        </div>
        {[
          { label: "Organelles", pos: "left-[4%] top-[10%]" },
          { label: "Membranes", pos: "left-[4%] bottom-[10%]" },
          { label: "Energy", pos: "right-[4%] top-[8%]" },
          { label: "Division", pos: "right-[4%] bottom-[8%]" },
          { label: "DNA", pos: "right-[2%] top-1/2 -translate-y-1/2" },
        ].map((n) => (
          <div
            key={n.label}
            className={cn(
              "absolute rounded-lg border border-accent/40 bg-background px-2.5 py-1 text-[10px] font-medium shadow-sm",
              n.pos,
            )}
          >
            {n.label}
          </div>
        ))}
      </div>
    </div>
  );
}

export function AnalyticsScreen() {
  return (
    <div
      aria-hidden
      className="flex h-full flex-col overflow-hidden rounded-2xl border border-border/60 bg-card text-left shadow-2xl"
    >
      <WindowChrome title="Analytics — This semester" />
      <div className="flex-1 space-y-3 p-4">
        <div className="grid grid-cols-3 gap-2.5">
          {[
            { v: "42h", l: "Study time" },
            { v: "91%", l: "Avg. score" },
            { v: "318", l: "Cards mastered" },
          ].map((s) => (
            <div key={s.l} className="rounded-xl border border-border/60 bg-background p-3">
              <p className="text-base font-bold">{s.v}</p>
              <p className="text-[10px] text-muted-foreground">{s.l}</p>
            </div>
          ))}
        </div>
        <div className="rounded-xl border border-border/60 bg-background p-3">
          <Bar w="100px" className="mb-3 bg-foreground/25" />
          <svg viewBox="0 0 300 80" className="h-20 w-full">
            <path
              d="M0,65 C40,60 60,40 100,42 C140,44 160,25 200,22 C240,19 260,10 300,6"
              fill="none"
              stroke="var(--gold)"
              strokeWidth="2.5"
            />
            <path
              d="M0,65 C40,60 60,40 100,42 C140,44 160,25 200,22 C240,19 260,10 300,6 L300,80 L0,80 Z"
              fill="var(--gold)"
              fillOpacity="0.12"
            />
          </svg>
          <div className="mt-1 flex justify-between text-[9px] text-muted-foreground">
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
              <span key={d}>{d}</span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
