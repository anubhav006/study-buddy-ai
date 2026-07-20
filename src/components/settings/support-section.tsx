import type { LucideIcon } from "lucide-react";
import {
  Bug,
  ExternalLink,
  FileText,
  LifeBuoy,
  Mail,
  MessageSquarePlus,
  ScrollText,
  Shield,
} from "lucide-react";
import { toast } from "sonner";
import { SettingsSection } from "@/components/settings/primitives";

type LinkItem = {
  icon: LucideIcon;
  label: string;
  hint: string;
  external?: boolean;
  onClick?: () => void;
};

function LinkGrid({ items }: { items: LinkItem[] }) {
  return (
    <div className="grid gap-3 py-4 sm:grid-cols-2">
      {items.map((it) => {
        const Icon = it.icon;
        return (
          <button
            key={it.label}
            type="button"
            onClick={it.onClick ?? (() => toast.info(`${it.label} — coming soon`))}
            className="group flex items-center gap-3 rounded-2xl border border-border/60 bg-muted/20 p-4 text-left transition-all hover:-translate-y-0.5 hover:border-accent/40 hover:bg-accent/5 hover:shadow-sm"
          >
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-accent/12 text-accent">
              <Icon className="h-5 w-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-1.5 text-sm font-medium">
                {it.label}
                {it.external ? (
                  <ExternalLink className="h-3.5 w-3.5 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
                ) : null}
              </span>
              <span className="block text-xs text-muted-foreground">{it.hint}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

export function SupportSection() {
  const items: LinkItem[] = [
    { icon: LifeBuoy, label: "Help Center", hint: "Guides and FAQs", external: true },
    { icon: Mail, label: "Contact Support", hint: "Reach our team" },
    { icon: Bug, label: "Report a Bug", hint: "Something broken? Tell us" },
    { icon: MessageSquarePlus, label: "Send Feedback", hint: "Share an idea" },
    { icon: Shield, label: "Privacy Policy", hint: "How we handle your data", external: true },
    { icon: ScrollText, label: "Terms of Service", hint: "The legal details", external: true },
  ];

  return (
    <SettingsSection
      id="support"
      icon={LifeBuoy}
      title="Support"
      description="Get help, share feedback and read our policies."
    >
      <LinkGrid items={items} />
    </SettingsSection>
  );
}

const CHANGELOG = [
  { version: "2.4.0", date: "Jul 2026", note: "New Settings & Preferences center." },
  { version: "2.3.1", date: "Jun 2026", note: "Faster flashcard review and bug fixes." },
  { version: "2.3.0", date: "Jun 2026", note: "Adaptive quiz difficulty." },
];

export function AboutSection() {
  return (
    <SettingsSection
      id="about"
      icon={FileText}
      title="About"
      description="Version details and what's new in DocTutor."
    >
      <div className="flex items-center justify-between border-b border-border/50 py-4">
        <div>
          <div className="text-sm font-medium">App version</div>
          <div className="text-sm text-muted-foreground">DocTutor for Web</div>
        </div>
        <span className="rounded-lg bg-muted px-3 py-1 font-mono text-sm">v2.4.0</span>
      </div>

      <div className="py-4">
        <div className="mb-3 text-sm font-medium">What's new · Changelog</div>
        <ol className="relative space-y-4 border-l border-border/60 pl-5">
          {CHANGELOG.map((c, i) => (
            <li key={c.version} className="relative">
              <span
                className={`absolute -left-[27px] top-1 grid h-4 w-4 place-items-center rounded-full border-2 border-card ${
                  i === 0 ? "bg-accent" : "bg-muted-foreground/40"
                }`}
              />
              <div className="flex items-center gap-2">
                <span className="font-medium">v{c.version}</span>
                <span className="text-xs text-muted-foreground">{c.date}</span>
                {i === 0 ? (
                  <span className="rounded-full bg-accent/15 px-2 py-0.5 text-[10px] font-medium text-accent">
                    Latest
                  </span>
                ) : null}
              </div>
              <p className="text-sm text-muted-foreground">{c.note}</p>
            </li>
          ))}
        </ol>
      </div>
    </SettingsSection>
  );
}
