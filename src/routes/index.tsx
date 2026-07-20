import { createFileRoute, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { LandingNav } from "@/components/landing/nav";
import { Hero } from "@/components/landing/hero";
import {
  Benefits,
  Features,
  HowItWorks,
  Showcase,
  TrustedBy,
  WhyChoose,
} from "@/components/landing/sections";
import {
  FAQ,
  FinalCta,
  Footer,
  Pricing,
  Testimonials,
} from "@/components/landing/sections-secondary";

export const Route = createFileRoute("/")({
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getSession();
    if (data.session) throw redirect({ to: "/dashboard" });
  },
  head: () => ({
    meta: [
      { title: "DocTutor — Study Smarter with AI, Not Harder" },
      {
        name: "description",
        content:
          "Upload your PDFs, notes, or documents and instantly generate AI summaries, flashcards, quizzes, mind maps, notes, and personalized study plans — all in one platform.",
      },
      {
        name: "keywords",
        content:
          "AI study tool, flashcards, quiz generator, AI summaries, study planner, mind maps, exam prep",
      },
      { property: "og:title", content: "DocTutor — Study Smarter with AI, Not Harder" },
      {
        property: "og:description",
        content:
          "Turn any document into summaries, flashcards, quizzes, mind maps, and a personalized study plan with AI.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: "DocTutor — Study Smarter with AI, Not Harder" },
    ],
  }),
  component: Landing,
});

function Landing() {
  return (
    <div className="min-h-screen bg-background">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[60] focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:text-primary-foreground"
      >
        Skip to content
      </a>
      <LandingNav />
      <main id="main">
        <Hero />
        <TrustedBy />
        <Features />
        <HowItWorks />
        <Showcase />
        <Benefits />
        <WhyChoose />
        <Testimonials />
        <Pricing />
        <FAQ />
        <FinalCta />
      </main>
      <Footer />
    </div>
  );
}
