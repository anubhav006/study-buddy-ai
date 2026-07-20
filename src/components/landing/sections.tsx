import { useState } from "react";
import {
  BarChart3,
  BookMarked,
  Brain,
  Building2,
  CalendarCheck,
  Check,
  FileText,
  GraduationCap,
  Landmark,
  Layers,
  Library,
  MessagesSquare,
  Network,
  NotebookPen,
  School,
  Sparkles,
  Upload,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Reveal, RevealGroup, RevealItem } from "./reveal";
import {
  AnalyticsScreen,
  ChatScreen,
  DashboardScreen,
  FlashcardsScreen,
  MindMapScreen,
  NotesScreen,
  QuizScreen,
} from "./mockups";

/* ── Section shell ────────────────────────────────────────────────────── */

export function SectionHeading({
  eyebrow,
  title,
  subtitle,
  id,
}: {
  eyebrow: string;
  title: string;
  subtitle?: string;
  id?: string;
}) {
  return (
    <Reveal className="mx-auto max-w-2xl text-center">
      <span className="inline-block rounded-full border border-accent/30 bg-accent/10 px-3.5 py-1 text-xs font-semibold uppercase tracking-wider text-accent">
        {eyebrow}
      </span>
      <h2 id={id} className="mt-4 font-display text-3xl font-bold tracking-tight md:text-5xl">
        {title}
      </h2>
      {subtitle && <p className="mt-4 text-balance text-muted-foreground md:text-lg">{subtitle}</p>}
    </Reveal>
  );
}

/* ── Trusted by ───────────────────────────────────────────────────────── */

const TRUSTED = [
  { icon: Landmark, name: "Northgate University" },
  { icon: School, name: "Westfield College" },
  { icon: Library, name: "Aria Institute" },
  { icon: Building2, name: "Cortex Labs" },
  { icon: GraduationCap, name: "Bright Academy" },
  { icon: BookMarked, name: "Lumen Prep" },
  { icon: Landmark, name: "St. Clair University" },
  { icon: Building2, name: "Nova Learning" },
];

export function TrustedBy() {
  return (
    <section
      className="border-y border-border/60 bg-card/40 py-12"
      aria-label="Trusted by universities and companies"
    >
      <Reveal>
        <p className="text-center text-xs font-semibold uppercase tracking-widest text-muted-foreground">
          Trusted by 50,000+ students, educators & teams at
        </p>
        <div className="marquee-mask mt-8 overflow-hidden">
          <div className="animate-marquee flex w-max items-center gap-14 pr-14">
            {[...TRUSTED, ...TRUSTED].map((t, i) => (
              <span
                key={`${t.name}-${i}`}
                className="flex shrink-0 items-center gap-2 text-muted-foreground/70 transition-colors hover:text-foreground"
              >
                <t.icon className="h-5 w-5" />
                <span className="whitespace-nowrap font-display text-sm font-semibold">
                  {t.name}
                </span>
              </span>
            ))}
          </div>
        </div>
      </Reveal>
    </section>
  );
}

/* ── Features ─────────────────────────────────────────────────────────── */

const FEATURES = [
  {
    icon: MessagesSquare,
    title: "AI Chat with Documents",
    body: "Ask questions in plain English and get answers grounded in your own material, with citations.",
    tint: "text-sky-500 bg-sky-500/10",
  },
  {
    icon: FileText,
    title: "AI Summaries",
    body: "Turn 60-page chapters into crisp, exam-ready summaries with key concepts highlighted.",
    tint: "text-accent bg-accent/10",
  },
  {
    icon: Layers,
    title: "Flashcards",
    body: "Auto-generated decks with spaced repetition that focus on what you actually forget.",
    tint: "text-violet-500 bg-violet-500/10",
  },
  {
    icon: Brain,
    title: "Quiz Generator",
    body: "MCQs, true/false, and short-answer quizzes created from your documents in seconds.",
    tint: "text-rose-500 bg-rose-500/10",
  },
  {
    icon: NotebookPen,
    title: "Smart Notes",
    body: "Structured, editable notes with definitions, examples, and callouts — generated instantly.",
    tint: "text-emerald-500 bg-emerald-500/10",
  },
  {
    icon: Network,
    title: "Mind Maps",
    body: "See how concepts connect with auto-built visual maps of every chapter and topic.",
    tint: "text-orange-500 bg-orange-500/10",
  },
  {
    icon: CalendarCheck,
    title: "Study Planner",
    body: "A personalized day-by-day plan built around your exam dates and weak areas.",
    tint: "text-cyan-500 bg-cyan-500/10",
  },
  {
    icon: BookMarked,
    title: "Revision Hub",
    body: "Everything due for review in one place — cards, quizzes, and notes, prioritized by AI.",
    tint: "text-amber-500 bg-amber-500/10",
  },
  {
    icon: BarChart3,
    title: "Analytics Dashboard",
    body: "Track study time, quiz scores, streaks, and mastery so you always know where you stand.",
    tint: "text-indigo-500 bg-indigo-500/10",
  },
];

export function Features() {
  return (
    <section
      id="features"
      className="scroll-mt-20 py-24 md:py-32"
      aria-labelledby="features-heading"
    >
      <div className="mx-auto max-w-7xl px-5 md:px-8">
        <SectionHeading
          id="features-heading"
          eyebrow="Features"
          title="Everything you need to ace your exams"
          subtitle="One upload powers nine study tools. No more juggling apps, tabs, and half-finished notes."
        />
        <RevealGroup className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => (
            <RevealItem key={f.title}>
              <article className="group h-full rounded-[20px] border border-border/60 bg-card p-7 shadow-sm transition-all duration-300 hover:-translate-y-1.5 hover:border-accent/40 hover:shadow-xl hover:shadow-accent/5">
                <span
                  className={cn(
                    "grid h-12 w-12 place-items-center rounded-2xl transition-transform duration-300 group-hover:scale-110",
                    f.tint,
                  )}
                >
                  <f.icon className="h-6 w-6" />
                </span>
                <h3 className="mt-5 font-display text-lg font-semibold">{f.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{f.body}</p>
              </article>
            </RevealItem>
          ))}
        </RevealGroup>
      </div>
    </section>
  );
}

/* ── How it works ─────────────────────────────────────────────────────── */

const STEPS = [
  {
    icon: Upload,
    step: "Step 1",
    title: "Upload Documents",
    body: "Drop in PDFs, DOCX, or plain notes. DocTutor reads every page in seconds.",
  },
  {
    icon: Sparkles,
    step: "Step 2",
    title: "AI Processes Content",
    body: "Our AI extracts key concepts and builds summaries, cards, quizzes, and maps.",
  },
  {
    icon: GraduationCap,
    step: "Step 3",
    title: "Learn Smarter with AI",
    body: "Chat, quiz, revise, and follow a study plan tailored to your exam.",
  },
];

export function HowItWorks() {
  return (
    <section
      id="how-it-works"
      className="scroll-mt-20 border-y border-border/60 bg-card/40 py-24 md:py-32"
      aria-labelledby="how-heading"
    >
      <div className="mx-auto max-w-6xl px-5 md:px-8">
        <SectionHeading
          id="how-heading"
          eyebrow="How it works"
          title="From document to mastery in three steps"
        />
        <div className="mt-16 grid gap-10 md:grid-cols-3 md:gap-6">
          {STEPS.map((s, i) => (
            <Reveal key={s.title} delay={i * 0.12} className="relative">
              {/* Animated connector to the next step */}
              {i < STEPS.length - 1 && (
                <>
                  <div
                    aria-hidden
                    className="connector-h absolute -right-3 top-10 hidden h-0.5 w-6 md:block lg:-right-4 lg:w-8"
                  />
                  <div
                    aria-hidden
                    className="connector-v absolute -bottom-8 left-1/2 h-6 w-0.5 -translate-x-1/2 md:hidden"
                  />
                </>
              )}
              <article className="group relative h-full rounded-[20px] border border-border/60 bg-background p-8 text-center shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-lg">
                <span className="absolute right-5 top-5 font-display text-5xl font-bold text-muted-foreground/10 transition-colors group-hover:text-accent/20">
                  {i + 1}
                </span>
                <span className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-gradient-to-br from-primary to-primary/70 text-primary-foreground shadow-lg shadow-primary/20 transition-transform duration-300 group-hover:scale-110 group-hover:rotate-3">
                  <s.icon className="h-7 w-7" />
                </span>
                <p className="mt-6 text-xs font-semibold uppercase tracking-widest text-accent">
                  {s.step}
                </p>
                <h3 className="mt-2 font-display text-xl font-semibold">{s.title}</h3>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{s.body}</p>
              </article>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ── Interactive product showcase ─────────────────────────────────────── */

const SHOWCASE_TABS = [
  { key: "dashboard", label: "Dashboard", icon: BarChart3, screen: DashboardScreen },
  { key: "chat", label: "AI Chat", icon: MessagesSquare, screen: ChatScreen },
  { key: "flashcards", label: "Flashcards", icon: Layers, screen: FlashcardsScreen },
  { key: "quiz", label: "Quiz Workspace", icon: Brain, screen: QuizScreen },
  { key: "notes", label: "Notes", icon: NotebookPen, screen: NotesScreen },
  { key: "mindmaps", label: "Mind Maps", icon: Network, screen: MindMapScreen },
  { key: "analytics", label: "Analytics", icon: BarChart3, screen: AnalyticsScreen },
] as const;

export function Showcase() {
  const [active, setActive] = useState<(typeof SHOWCASE_TABS)[number]["key"]>("dashboard");
  const ActiveScreen = SHOWCASE_TABS.find((t) => t.key === active)!.screen;

  return (
    <section
      id="showcase"
      className="scroll-mt-20 py-24 md:py-32"
      aria-labelledby="showcase-heading"
    >
      <div className="mx-auto max-w-6xl px-5 md:px-8">
        <SectionHeading
          id="showcase-heading"
          eyebrow="Product tour"
          title="One platform. Every study tool."
          subtitle="Switch between workspaces to see how DocTutor keeps your entire study life in one place."
        />

        <Reveal className="mt-12">
          <div
            role="tablist"
            aria-label="Product workspaces"
            className="flex flex-wrap justify-center gap-2"
          >
            {SHOWCASE_TABS.map((t) => (
              <button
                key={t.key}
                role="tab"
                aria-selected={active === t.key}
                aria-controls={`showcase-panel-${t.key}`}
                id={`showcase-tab-${t.key}`}
                onClick={() => setActive(t.key)}
                className={cn(
                  "flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-medium transition-all duration-200",
                  active === t.key
                    ? "bg-primary text-primary-foreground shadow-md"
                    : "border border-border/60 bg-card text-muted-foreground hover:border-accent/40 hover:text-foreground",
                )}
              >
                <t.icon className="h-3.5 w-3.5" />
                {t.label}
              </button>
            ))}
          </div>

          <div
            role="tabpanel"
            id={`showcase-panel-${active}`}
            aria-labelledby={`showcase-tab-${active}`}
            className="relative mx-auto mt-10 max-w-4xl"
          >
            <div
              aria-hidden
              className="glow-gold absolute inset-x-8 -bottom-10 -z-10 h-32 opacity-60"
            />
            <div key={active} className="animate-card-pop aspect-[16/10]">
              <ActiveScreen />
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

/* ── Benefits ─────────────────────────────────────────────────────────── */

const BENEFITS = [
  {
    title: "Save Study Time",
    body: "Cut hours of reading into minutes of focused learning.",
    stat: "10h+",
    statLabel: "saved weekly",
  },
  {
    title: "Improve Exam Scores",
    body: "Practice with AI quizzes that target your weak spots.",
    stat: "+23%",
    statLabel: "avg. score lift",
  },
  {
    title: "Generate Notes Instantly",
    body: "Clean, structured notes from any document in seconds.",
    stat: "8s",
    statLabel: "per document",
  },
  {
    title: "Understand Difficult Topics",
    body: "Chat with your material until every concept clicks.",
    stat: "24/7",
    statLabel: "AI tutor",
  },
  {
    title: "Learn Faster with AI",
    body: "Spaced repetition and active recall built into every tool.",
    stat: "2×",
    statLabel: "faster recall",
  },
  {
    title: "Stay Organized",
    body: "All your subjects, files, and progress in one workspace.",
    stat: "1",
    statLabel: "place for everything",
  },
];

export function Benefits() {
  return (
    <section
      className="border-y border-border/60 bg-card/40 py-24 md:py-32"
      aria-labelledby="benefits-heading"
    >
      <div className="mx-auto max-w-7xl px-5 md:px-8">
        <SectionHeading
          id="benefits-heading"
          eyebrow="Why students love it"
          title="Built to move your grades, not just your files"
        />
        <RevealGroup className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {BENEFITS.map((b) => (
            <RevealItem key={b.title}>
              <article className="group flex h-full items-start gap-5 rounded-[20px] border border-border/60 bg-background p-7 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-accent/40 hover:shadow-lg">
                <div className="shrink-0 text-center">
                  <p className="font-display text-3xl font-bold text-accent">{b.stat}</p>
                  <p className="mt-0.5 w-16 text-[10px] leading-tight text-muted-foreground">
                    {b.statLabel}
                  </p>
                </div>
                <div>
                  <h3 className="font-display font-semibold">{b.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{b.body}</p>
                </div>
              </article>
            </RevealItem>
          ))}
        </RevealGroup>
      </div>
    </section>
  );
}

/* ── Why choose DocTutor (comparison) ──────────────────────────────────── */

const COMPARISON = [
  {
    label: "Time to create study notes",
    old: "3–4 hours per chapter",
    ai: "Seconds, automatically",
  },
  {
    label: "Flashcards",
    old: "Written by hand, rarely reviewed",
    ai: "Auto-generated with spaced repetition",
  },
  {
    label: "Practice questions",
    old: "Hunt for past papers",
    ai: "Unlimited quizzes from your material",
  },
  {
    label: "Understanding hard topics",
    old: "Re-read and hope",
    ai: "Chat with your documents until it clicks",
  },
  {
    label: "Study planning",
    old: "Guesswork and cramming",
    ai: "Personalized plan around your exams",
  },
  { label: "Progress tracking", old: "None", ai: "Analytics, streaks & mastery scores" },
];

export function WhyChoose() {
  return (
    <section className="py-24 md:py-32" aria-labelledby="why-heading">
      <div className="mx-auto max-w-5xl px-5 md:px-8">
        <SectionHeading
          id="why-heading"
          eyebrow="Why DocTutor"
          title="Traditional studying vs. DocTutor"
          subtitle="Same syllabus. Same exam. A completely different way to prepare."
        />
        <Reveal className="mt-14">
          <div className="overflow-hidden rounded-[20px] border border-border/60 shadow-lg">
            <table className="w-full border-collapse text-sm">
              <caption className="sr-only">Comparison of traditional studying and DocTutor</caption>
              <thead>
                <tr className="bg-muted/60">
                  <th scope="col" className="w-1/3 px-5 py-4 text-left font-display font-semibold">
                    &nbsp;
                  </th>
                  <th
                    scope="col"
                    className="w-1/3 px-5 py-4 text-left font-display font-semibold text-muted-foreground"
                  >
                    Traditional studying
                  </th>
                  <th
                    scope="col"
                    className="w-1/3 bg-primary px-5 py-4 text-left font-display font-semibold text-primary-foreground"
                  >
                    <span className="flex items-center gap-1.5">
                      <Sparkles className="h-4 w-4 text-accent" /> With DocTutor
                    </span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {COMPARISON.map((row, i) => (
                  <tr
                    key={row.label}
                    className={cn("border-t border-border/60", i % 2 === 1 && "bg-muted/30")}
                  >
                    <th scope="row" className="px-5 py-4 text-left font-medium">
                      {row.label}
                    </th>
                    <td className="px-5 py-4 text-muted-foreground">
                      <span className="flex items-start gap-2">
                        <X className="mt-0.5 h-4 w-4 shrink-0 text-destructive/70" aria-hidden />
                        {row.old}
                      </span>
                    </td>
                    <td className="bg-primary/[0.04] px-5 py-4 font-medium dark:bg-accent/5">
                      <span className="flex items-start gap-2">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" aria-hidden />
                        {row.ai}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
