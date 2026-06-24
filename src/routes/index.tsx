import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { BookOpen, Brain, FileText, MessagesSquare, Sparkles, Layers, GraduationCap, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/")({
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getSession();
    if (data.session) throw redirect({ to: "/dashboard" });
  },
  head: () => ({
    meta: [
      { title: "StudyAI — Study smarter with AI" },
      { name: "description", content: "Upload your notes and let AI summarize, quiz, and explain. Built for students who want to learn faster." },
    ],
  }),
  component: Landing,
});

function Landing() {
  return (
    <div className="min-h-screen bg-background paper-grain">
      <header className="border-b border-border/60 bg-background/70 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
          <Link to="/" className="flex items-center gap-2">
            <span className="grid h-9 w-9 place-items-center rounded-md bg-primary text-primary-foreground">
              <GraduationCap className="h-5 w-5" />
            </span>
            <span className="font-display text-2xl">StudyAI</span>
          </Link>
          <nav className="flex items-center gap-3">
            <Link to="/auth" className="text-sm font-medium text-muted-foreground hover:text-foreground">Sign in</Link>
            <Button asChild size="sm"><Link to="/auth">Get started</Link></Button>
          </nav>
        </div>
      </header>

      <main>
        <section className="mx-auto max-w-6xl px-6 pt-20 pb-24 text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1 text-xs text-muted-foreground">
            <Sparkles className="h-3.5 w-3.5 text-accent" /> AI-powered study companion
          </span>
          <h1 className="mt-6 font-display text-5xl leading-[1.05] md:text-7xl">
            Read less. <em className="text-accent not-italic">Understand more.</em>
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg text-muted-foreground">
            Upload your notes, textbooks, and lecture PDFs. StudyAI turns them into summaries, flashcards, quizzes, and a conversation you can have with your own study material.
          </p>
          <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
            <Button asChild size="lg" className="h-12 px-6 text-base">
              <Link to="/auth">Start studying free <ArrowRight className="ml-2 h-4 w-4" /></Link>
            </Button>
            <a href="#features" className="text-sm font-medium text-muted-foreground hover:text-foreground">
              See how it works →
            </a>
          </div>
        </section>

        <section id="features" className="border-y border-border bg-card/40">
          <div className="mx-auto grid max-w-6xl gap-px bg-border px-0 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((f) => (
              <div key={f.title} className="bg-background p-8">
                <f.icon className="h-6 w-6 text-accent" />
                <h3 className="mt-4 font-display text-2xl">{f.title}</h3>
                <p className="mt-2 text-sm text-muted-foreground">{f.body}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-4xl px-6 py-24 text-center">
          <h2 className="font-display text-4xl md:text-5xl">A quieter way to revise.</h2>
          <p className="mx-auto mt-4 max-w-xl text-muted-foreground">
            No more highlighter chaos. Drop a document, get clarity.
          </p>
          <Button asChild size="lg" className="mt-8"><Link to="/auth">Create your account</Link></Button>
        </section>
      </main>

      <footer className="border-t border-border py-8 text-center text-sm text-muted-foreground">
        StudyAI · Built for students who want to learn faster.
      </footer>
    </div>
  );
}

const features = [
  { icon: FileText, title: "Upload anything", body: "PDF, DOCX, or TXT — StudyAI reads it instantly and remembers every page." },
  { icon: MessagesSquare, title: "Chat with your notes", body: "Ask questions in plain English. Answers grounded in your own material." },
  { icon: BookOpen, title: "Instant summaries", body: "Bullet points, key concepts, definitions, and exam-ready notes." },
  { icon: Layers, title: "Smart flashcards", body: "Auto-generated cards that focus on what matters for your exam." },
  { icon: Brain, title: "Practice quizzes", body: "MCQs, true/false, and short answers — grade yourself in seconds." },
  { icon: Sparkles, title: "Track your streak", body: "See how consistent you are. Small daily wins, big exam results." },
];
