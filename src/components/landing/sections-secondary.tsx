import { Link } from "@tanstack/react-router";
import { ArrowRight, Check, GraduationCap, Sparkles, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { cn } from "@/lib/utils";
import { Reveal, RevealGroup, RevealItem } from "./reveal";
import { SectionHeading } from "./sections";

/* ── Testimonials ─────────────────────────────────────────────────────── */

const TESTIMONIALS = [
  {
    name: "Sarah Chen",
    school: "Stanford University · Pre-Med",
    initials: "SC",
    tint: "bg-rose-500/15 text-rose-500",
    quote:
      "I uploaded my entire anatomy textbook and StudyAI built 400 flashcards overnight. My midterm score went from a B- to an A. I genuinely don't study without it anymore.",
  },
  {
    name: "Miguel Alvarez",
    school: "UT Austin · Computer Science",
    initials: "MA",
    tint: "bg-sky-500/15 text-sky-500",
    quote:
      "The AI chat is like having a TA available at 2am. I ask it about my own lecture slides and it explains things better than the lecture did.",
  },
  {
    name: "Priya Sharma",
    school: "University of Toronto · Law",
    initials: "PS",
    tint: "bg-violet-500/15 text-violet-500",
    quote:
      "Case briefs used to eat my weekends. Now I get structured notes in seconds and spend my time actually understanding the material. Passed the bar prep mocks with room to spare.",
  },
  {
    name: "James Okafor",
    school: "Imperial College London · Engineering",
    initials: "JO",
    tint: "bg-emerald-500/15 text-emerald-500",
    quote:
      "The study planner is the killer feature. It knew my exam dates, saw my weak topics from quiz results, and built a plan that actually fit my schedule.",
  },
  {
    name: "Emma Larsen",
    school: "KU Copenhagen · Psychology",
    initials: "EL",
    tint: "bg-amber-500/15 text-amber-600",
    quote:
      "Mind maps changed how I revise. Seeing a whole chapter as connected concepts instead of 40 pages of text made everything finally stick.",
  },
  {
    name: "David Kim",
    school: "Seoul National University · Medicine",
    initials: "DK",
    tint: "bg-cyan-500/15 text-cyan-500",
    quote:
      "I was skeptical about AI quizzes, but they caught gaps I didn't know I had. The analytics showed exactly which topics were dragging my scores down.",
  },
];

function Stars() {
  return (
    <span className="flex gap-0.5" aria-label="5 out of 5 stars">
      {Array.from({ length: 5 }, (_, i) => (
        <Star key={i} className="h-3.5 w-3.5 fill-accent text-accent" aria-hidden />
      ))}
    </span>
  );
}

export function Testimonials() {
  return (
    <section
      className="border-y border-border/60 bg-card/40 py-24 md:py-32"
      aria-labelledby="testimonials-heading"
    >
      <div className="mx-auto max-w-7xl px-5 md:px-8">
        <SectionHeading
          id="testimonials-heading"
          eyebrow="Testimonials"
          title="Loved by students everywhere"
          subtitle="Join 50,000+ students who stopped drowning in notes and started acing exams."
        />
        <RevealGroup className="mt-14 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {TESTIMONIALS.map((t) => (
            <RevealItem key={t.name}>
              <figure className="flex h-full flex-col rounded-[20px] border border-border/60 bg-background p-7 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-lg">
                <Stars />
                <blockquote className="mt-4 flex-1 text-sm leading-relaxed text-foreground/90">
                  “{t.quote}”
                </blockquote>
                <figcaption className="mt-6 flex items-center gap-3">
                  <span
                    aria-hidden
                    className={cn(
                      "grid h-11 w-11 place-items-center rounded-full font-display text-sm font-bold",
                      t.tint,
                    )}
                  >
                    {t.initials}
                  </span>
                  <div>
                    <p className="text-sm font-semibold">{t.name}</p>
                    <p className="text-xs text-muted-foreground">{t.school}</p>
                  </div>
                </figcaption>
              </figure>
            </RevealItem>
          ))}
        </RevealGroup>
      </div>
    </section>
  );
}

/* ── Pricing ──────────────────────────────────────────────────────────── */

const PLANS = [
  {
    name: "Free",
    price: "$0",
    period: "forever",
    tagline: "Everything you need to try AI-powered studying.",
    cta: "Get Started Free",
    popular: false,
    features: [
      "3 document uploads / month",
      "AI summaries & smart notes",
      "50 flashcards / month",
      "5 AI quizzes / month",
      "Basic analytics",
    ],
  },
  {
    name: "Pro",
    price: "$9",
    period: "per month",
    tagline: "For serious students who want every tool, unlimited.",
    cta: "Start Pro Free Trial",
    popular: true,
    features: [
      "Unlimited document uploads",
      "Unlimited AI chat with documents",
      "Unlimited flashcards & quizzes",
      "Mind maps & revision hub",
      "Personalized study planner",
      "Full analytics dashboard",
      "Priority AI processing",
    ],
  },
  {
    name: "Team",
    price: "$29",
    period: "per month",
    tagline: "For study groups, classes, and institutions.",
    cta: "Contact Sales",
    popular: false,
    features: [
      "Everything in Pro",
      "Up to 10 members",
      "Shared decks & documents",
      "Group progress dashboard",
      "Admin controls",
      "Dedicated support",
    ],
  },
];

export function Pricing() {
  return (
    <section id="pricing" className="scroll-mt-20 py-24 md:py-32" aria-labelledby="pricing-heading">
      <div className="mx-auto max-w-6xl px-5 md:px-8">
        <SectionHeading
          id="pricing-heading"
          eyebrow="Pricing"
          title="Simple pricing that scales with you"
          subtitle="Start free. Upgrade when your study load does. Cancel anytime."
        />
        <div className="mt-14 grid items-stretch gap-6 lg:grid-cols-3">
          {PLANS.map((p, i) => (
            <Reveal key={p.name} delay={i * 0.1} className="h-full">
              <article
                className={cn(
                  "relative flex h-full flex-col rounded-[20px] border p-8 transition-all duration-300 hover:-translate-y-1.5",
                  p.popular
                    ? "border-accent/50 bg-card shadow-2xl shadow-accent/10 lg:scale-[1.04]"
                    : "border-border/60 bg-card shadow-sm hover:shadow-lg",
                )}
              >
                {p.popular && (
                  <span className="absolute -top-3.5 left-1/2 -translate-x-1/2 rounded-full bg-gradient-to-r from-accent to-accent/80 px-4 py-1 text-xs font-bold text-accent-foreground shadow-md">
                    ✦ Most Popular
                  </span>
                )}
                <h3 className="font-display text-lg font-semibold">{p.name}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{p.tagline}</p>
                <p className="mt-6 flex items-baseline gap-1.5">
                  <span className="font-display text-5xl font-bold tracking-tight">{p.price}</span>
                  <span className="text-sm text-muted-foreground">/ {p.period}</span>
                </p>
                <ul className="mt-7 flex-1 space-y-3">
                  {p.features.map((f) => (
                    <li key={f} className="flex items-start gap-2.5 text-sm">
                      <span
                        className={cn(
                          "mt-0.5 grid h-4.5 w-4.5 shrink-0 place-items-center rounded-full",
                          p.popular ? "bg-accent/20" : "bg-muted",
                        )}
                      >
                        <Check
                          className={cn(
                            "h-3 w-3",
                            p.popular ? "text-accent" : "text-foreground/70",
                          )}
                          aria-hidden
                        />
                      </span>
                      {f}
                    </li>
                  ))}
                </ul>
                <Button
                  asChild
                  size="lg"
                  variant={p.popular ? "default" : "outline"}
                  className={cn(
                    "mt-8 w-full rounded-full transition-transform hover:scale-[1.02]",
                    p.popular && "shadow-lg shadow-primary/20",
                  )}
                >
                  <Link to="/auth">{p.cta}</Link>
                </Button>
              </article>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ── FAQ ──────────────────────────────────────────────────────────────── */

const FAQS = [
  {
    q: "What file formats are supported?",
    a: "StudyAI supports PDF, DOCX, and plain text (TXT) files. Upload lecture slides, textbooks, handwritten notes exported as PDF, or paste text directly — we handle documents up to hundreds of pages.",
  },
  {
    q: "How does AI generate quizzes?",
    a: "Our AI reads your document, identifies the key concepts, definitions, and relationships, then writes multiple-choice, true/false, and short-answer questions targeting them. Quizzes adapt over time — topics you miss show up more often until you master them.",
  },
  {
    q: "Is my data secure?",
    a: "Yes. Your documents are encrypted in transit and at rest, stored privately in your account, and never used to train AI models. You can delete your documents and account at any time, permanently.",
  },
  {
    q: "Can I export notes?",
    a: "Absolutely. Summaries, smart notes, and flashcards can be exported so you can print them, share them with classmates, or bring them into other tools you already use.",
  },
  {
    q: "Does it work on mobile?",
    a: "Yes — StudyAI is fully responsive and works in any modern mobile browser. Review flashcards on the bus, take a quick quiz between classes, and pick up exactly where you left off on your laptop.",
  },
];

export function FAQ() {
  return (
    <section
      id="faq"
      className="scroll-mt-20 border-y border-border/60 bg-card/40 py-24 md:py-32"
      aria-labelledby="faq-heading"
    >
      <div className="mx-auto max-w-3xl px-5 md:px-8">
        <SectionHeading id="faq-heading" eyebrow="FAQ" title="Frequently asked questions" />
        <Reveal className="mt-12">
          <Accordion type="single" collapsible className="space-y-3">
            {FAQS.map((f, i) => (
              <AccordionItem
                key={f.q}
                value={`faq-${i}`}
                className="rounded-[20px] border border-border/60 bg-background px-6 shadow-sm transition-colors data-[state=open]:border-accent/40"
              >
                <AccordionTrigger className="py-5 text-base font-semibold hover:no-underline">
                  {f.q}
                </AccordionTrigger>
                <AccordionContent className="text-sm leading-relaxed text-muted-foreground">
                  {f.a}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </Reveal>
      </div>
    </section>
  );
}

/* ── Final CTA ────────────────────────────────────────────────────────── */

export function FinalCta() {
  return (
    <section className="py-24 md:py-32" aria-labelledby="cta-heading">
      <div className="mx-auto max-w-6xl px-5 md:px-8">
        <Reveal>
          <div className="relative overflow-hidden rounded-[28px] bg-primary px-6 py-16 text-center shadow-2xl md:px-16 md:py-24">
            <div aria-hidden className="pointer-events-none absolute inset-0">
              <div className="glow-gold animate-aurora absolute -left-24 -top-24 h-80 w-80 rounded-full" />
              <div className="glow-gold animate-aurora absolute -bottom-32 -right-16 h-96 w-96 rounded-full [animation-delay:-8s]" />
              <div
                className="absolute inset-0 opacity-[0.06]"
                style={{
                  backgroundImage: "radial-gradient(circle, currentColor 1px, transparent 1px)",
                  backgroundSize: "22px 22px",
                }}
              />
            </div>
            <div className="relative">
              <span className="inline-flex items-center gap-2 rounded-full border border-primary-foreground/20 bg-primary-foreground/10 px-4 py-1.5 text-xs font-medium text-primary-foreground/90 backdrop-blur">
                <Sparkles className="h-3.5 w-3.5 text-accent" /> Free forever plan available
              </span>
              <h2
                id="cta-heading"
                className="mx-auto mt-6 max-w-2xl font-display text-3xl font-bold tracking-tight text-primary-foreground md:text-5xl"
              >
                Ready to Transform the Way You Study?
              </h2>
              <p className="mx-auto mt-4 max-w-xl text-balance text-primary-foreground/75 md:text-lg">
                Join 50,000+ students learning faster with AI. Upload your first document and see
                the difference in minutes.
              </p>
              <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
                <Button
                  asChild
                  size="lg"
                  className="h-12 rounded-full bg-accent px-8 text-base font-semibold text-accent-foreground shadow-lg transition-all hover:scale-[1.03] hover:bg-accent/90"
                >
                  <Link to="/auth">
                    Start Free <ArrowRight className="ml-1 h-4 w-4" />
                  </Link>
                </Button>
                <Button
                  asChild
                  size="lg"
                  variant="outline"
                  className="h-12 rounded-full border-primary-foreground/30 bg-primary-foreground/10 px-8 text-base text-primary-foreground backdrop-blur transition-all hover:scale-[1.03] hover:bg-primary-foreground/20 hover:text-primary-foreground"
                >
                  <a href="#showcase">Book Demo</a>
                </Button>
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

/* ── Footer ───────────────────────────────────────────────────────────── */

const FOOTER_COLS = [
  {
    heading: "Product",
    links: ["Features", "Pricing", "Blog", "Documentation", "Roadmap", "API"],
  },
  {
    heading: "Support",
    links: ["Privacy Policy", "Terms", "Contact"],
  },
];

// Brand icons — lucide dropped brand glyphs, so these are inline SVGs
// matching the lucide 24×24 / currentColor conventions.
function GithubIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden>
      <path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.11.79-.25.79-.55v-2.15c-3.2.7-3.87-1.36-3.87-1.36-.52-1.33-1.28-1.68-1.28-1.68-1.04-.71.08-.7.08-.7 1.15.08 1.76 1.19 1.76 1.19 1.03 1.76 2.7 1.25 3.35.96.11-.75.4-1.25.73-1.54-2.55-.29-5.23-1.28-5.23-5.68 0-1.26.45-2.28 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.18 1.18a11.1 11.1 0 0 1 5.8 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.83 1.19 3.09 0 4.41-2.69 5.38-5.25 5.67.41.35.78 1.05.78 2.12v3.14c0 .3.21.66.8.55A11.51 11.51 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z" />
    </svg>
  );
}

function LinkedinIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden>
      <path d="M20.45 20.45h-3.55v-5.57c0-1.33-.03-3.04-1.85-3.04-1.86 0-2.14 1.45-2.14 2.94v5.67H9.35V9h3.41v1.56h.05c.47-.9 1.63-1.85 3.36-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28ZM5.34 7.43a2.06 2.06 0 1 1 0-4.12 2.06 2.06 0 0 1 0 4.12ZM7.12 20.45H3.55V9h3.57v11.45Z" />
    </svg>
  );
}

function TwitterIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden>
      <path d="M18.24 2.25h3.31l-7.23 8.26 8.5 11.24h-6.66l-5.21-6.82-5.97 6.82H1.67l7.73-8.84L1.25 2.25h6.83l4.71 6.23 5.45-6.23Zm-1.16 17.52h1.83L7.08 4.13H5.12l11.96 15.64Z" />
    </svg>
  );
}

function DiscordIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden>
      <path d="M20.32 4.37a19.8 19.8 0 0 0-4.89-1.52.07.07 0 0 0-.08.04c-.21.38-.44.87-.6 1.25a18.3 18.3 0 0 0-5.5 0 12.6 12.6 0 0 0-.61-1.25.08.08 0 0 0-.08-.04 19.74 19.74 0 0 0-4.88 1.52.07.07 0 0 0-.04.03C.53 9.05-.32 13.58.1 18.06c0 .02.01.04.03.05a19.9 19.9 0 0 0 6 3.03c.03.01.06 0 .08-.02.46-.63.87-1.3 1.22-2a.08.08 0 0 0-.04-.11 13.1 13.1 0 0 1-1.87-.9.08.08 0 0 1-.01-.12c.13-.1.25-.19.37-.29a.07.07 0 0 1 .08-.01c3.93 1.8 8.18 1.8 12.06 0a.07.07 0 0 1 .08 0c.12.11.24.21.37.3a.08.08 0 0 1-.01.13c-.6.35-1.22.64-1.87.89a.08.08 0 0 0-.04.11c.36.7.77 1.37 1.22 2 .02.03.05.04.08.03a19.84 19.84 0 0 0 6.02-3.03.08.08 0 0 0 .03-.05c.5-5.18-.84-9.68-3.55-13.66a.06.06 0 0 0-.03-.03ZM8.02 15.33c-1.18 0-2.16-1.08-2.16-2.42 0-1.33.96-2.42 2.16-2.42 1.21 0 2.18 1.1 2.16 2.42 0 1.34-.96 2.42-2.16 2.42Zm7.97 0c-1.18 0-2.15-1.08-2.15-2.42 0-1.33.95-2.42 2.15-2.42 1.21 0 2.18 1.1 2.16 2.42 0 1.34-.95 2.42-2.16 2.42Z" />
    </svg>
  );
}

const SOCIALS = [
  { icon: GithubIcon, label: "GitHub", href: "https://github.com" },
  { icon: LinkedinIcon, label: "LinkedIn", href: "https://linkedin.com" },
  { icon: TwitterIcon, label: "Twitter", href: "https://twitter.com" },
  { icon: DiscordIcon, label: "Discord", href: "https://discord.com" },
];

export function Footer() {
  return (
    <footer className="border-t border-border/60 bg-card/40">
      <div className="mx-auto max-w-7xl px-5 py-14 md:px-8">
        <div className="grid gap-10 md:grid-cols-[1.5fr_1fr_1fr]">
          <div>
            <Link to="/" className="flex items-center gap-2.5" aria-label="StudyAI home">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-primary to-primary/70 text-primary-foreground">
                <GraduationCap className="h-5 w-5" />
              </span>
              <span className="font-display text-xl font-bold">StudyAI</span>
            </Link>
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-muted-foreground">
              The AI-powered learning platform that turns your study materials into summaries,
              flashcards, quizzes, mind maps, and personalized study plans.
            </p>
            <div className="mt-6 flex gap-2">
              {SOCIALS.map((s) => (
                <a
                  key={s.label}
                  href={s.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={s.label}
                  className="grid h-9 w-9 place-items-center rounded-full border border-border/60 bg-background text-muted-foreground transition-all hover:-translate-y-0.5 hover:border-accent/40 hover:text-foreground"
                >
                  <s.icon className="h-4 w-4" />
                </a>
              ))}
            </div>
          </div>

          {FOOTER_COLS.map((col) => (
            <nav key={col.heading} aria-label={col.heading}>
              <h3 className="font-display text-sm font-semibold">{col.heading}</h3>
              <ul className="mt-4 space-y-2.5">
                {col.links.map((l) => (
                  <li key={l}>
                    <a
                      href="#"
                      className="text-sm text-muted-foreground transition-colors hover:text-foreground"
                    >
                      {l}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-border/60 pt-7 sm:flex-row">
          <p className="text-xs text-muted-foreground">© 2026 StudyAI. All rights reserved.</p>
          <p className="text-xs text-muted-foreground">
            Made for students who want to learn faster.
          </p>
        </div>
      </div>
    </footer>
  );
}
