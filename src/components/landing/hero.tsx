import { Link } from "@tanstack/react-router";
import { motion, useReducedMotion } from "motion/react";
import { ArrowRight, FileUp, Layers, Play, Sparkles, TrendingUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DashboardScreen } from "./mockups";

// Hero — headline, dual CTA, and a perspective-tilted dashboard mockup with
// floating glass chips and drifting aurora blobs behind everything.
export function Hero() {
  const reduce = useReducedMotion();

  return (
    <section
      className="relative overflow-hidden pb-20 pt-32 md:pb-28 md:pt-40"
      aria-labelledby="hero-heading"
    >
      {/* Background aurora */}
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
        <div className="glow-gold animate-aurora absolute -top-32 left-1/2 h-[34rem] w-[52rem] -translate-x-1/2 rounded-full" />
        <div className="glow-ink animate-aurora absolute -left-40 top-40 h-96 w-96 rounded-full [animation-delay:-6s]" />
        <div className="glow-gold animate-aurora absolute -right-32 top-72 h-80 w-80 rounded-full opacity-60 [animation-delay:-12s]" />
      </div>

      <div className="mx-auto max-w-7xl px-5 text-center md:px-8">
        <motion.div
          initial={reduce ? false : { opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: [0.21, 0.47, 0.32, 0.98] }}
        >
          <span className="glass inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-medium text-muted-foreground shadow-sm">
            <Sparkles className="h-3.5 w-3.5 text-accent" />
            Your all-in-one AI study companion
            <span className="rounded-full bg-accent/20 px-2 py-0.5 text-[10px] font-semibold text-accent">
              New
            </span>
          </span>
        </motion.div>

        <motion.h1
          id="hero-heading"
          className="mx-auto mt-7 max-w-4xl font-display text-5xl font-bold leading-[1.06] tracking-tight sm:text-6xl md:text-7xl"
          initial={reduce ? false : { opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.08, ease: [0.21, 0.47, 0.32, 0.98] }}
        >
          Study Smarter with AI, <span className="text-gradient">Not Harder.</span>
        </motion.h1>

        <motion.p
          className="mx-auto mt-6 max-w-2xl text-balance text-base text-muted-foreground md:text-lg"
          initial={reduce ? false : { opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.16, ease: [0.21, 0.47, 0.32, 0.98] }}
        >
          Upload your PDFs, notes, or documents and instantly generate AI summaries, flashcards,
          quizzes, mind maps, notes, and personalized study plans — all in one platform.
        </motion.p>

        <motion.div
          className="mt-9 flex flex-wrap items-center justify-center gap-3"
          initial={reduce ? false : { opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.24, ease: [0.21, 0.47, 0.32, 0.98] }}
        >
          <Button
            asChild
            size="lg"
            className="h-12 rounded-full px-7 text-base shadow-lg shadow-primary/25 transition-all hover:scale-[1.03] hover:shadow-xl hover:shadow-primary/30"
          >
            <Link to="/auth">
              Get Started Free <ArrowRight className="ml-1 h-4 w-4" />
            </Link>
          </Button>
          <Button
            asChild
            variant="outline"
            size="lg"
            className="glass h-12 rounded-full px-7 text-base transition-all hover:scale-[1.03]"
          >
            <a href="#showcase">
              <Play className="mr-1 h-4 w-4 fill-current" /> Watch Demo
            </a>
          </Button>
        </motion.div>

        <motion.p
          className="mt-5 text-xs text-muted-foreground"
          initial={reduce ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.7, delay: 0.35 }}
        >
          Free forever plan · No credit card required · Set up in 30 seconds
        </motion.p>

        {/* 3D dashboard mockup with floating chips */}
        <motion.div
          className="relative mx-auto mt-16 max-w-4xl [perspective:1600px]"
          initial={reduce ? false : { opacity: 0, y: 60 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.9, delay: 0.3, ease: [0.21, 0.47, 0.32, 0.98] }}
        >
          <div className="aspect-[16/10] transition-transform duration-700 [transform:rotateX(14deg)] hover:[transform:rotateX(6deg)]">
            <DashboardScreen />
          </div>

          {/* Floating UI chips */}
          <div
            aria-hidden
            className="animate-float glass absolute -left-4 top-10 hidden items-center gap-2.5 rounded-2xl px-4 py-3 shadow-xl md:flex"
          >
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-accent/20">
              <FileUp className="h-4 w-4 text-accent" />
            </span>
            <div className="text-left">
              <p className="text-xs font-semibold">lecture-notes.pdf</p>
              <p className="text-[10px] text-muted-foreground">Summarized in 8s</p>
            </div>
          </div>
          <div
            aria-hidden
            className="animate-float-delayed glass absolute -right-6 top-24 hidden items-center gap-2.5 rounded-2xl px-4 py-3 shadow-xl md:flex"
          >
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-emerald-500/15">
              <TrendingUp className="h-4 w-4 text-emerald-500" />
            </span>
            <div className="text-left">
              <p className="text-xs font-semibold">Exam score +23%</p>
              <p className="text-[10px] text-muted-foreground">vs. last semester</p>
            </div>
          </div>
          <div
            aria-hidden
            className="animate-float glass absolute -bottom-4 left-10 hidden items-center gap-2.5 rounded-2xl px-4 py-3 shadow-xl [animation-delay:-2s] md:flex"
          >
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-primary/10">
              <Layers className="h-4 w-4 text-primary dark:text-accent" />
            </span>
            <div className="text-left">
              <p className="text-xs font-semibold">48 flashcards ready</p>
              <p className="text-[10px] text-muted-foreground">Auto-generated</p>
            </div>
          </div>

          {/* Reflection glow under the mockup */}
          <div
            aria-hidden
            className="glow-gold absolute -bottom-16 left-1/2 -z-10 h-40 w-3/4 -translate-x-1/2 opacity-70"
          />
        </motion.div>
      </div>
    </section>
  );
}
