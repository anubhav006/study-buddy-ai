import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useCallback } from "react";
import { SlidersHorizontal } from "lucide-react";
import { ProfileSection } from "@/components/settings/profile-section";
import { AccountSection } from "@/components/settings/account-section";
import { AppearanceSection } from "@/components/settings/appearance-section";
import { AISection } from "@/components/settings/ai-section";
import { StudySection } from "@/components/settings/study-section";
import { NotificationsSection } from "@/components/settings/notifications-section";
import { SecuritySection } from "@/components/settings/security-section";
import { StorageSection } from "@/components/settings/storage-section";
import { SubscriptionSection } from "@/components/settings/subscription-section";
import { AboutSection, SupportSection } from "@/components/settings/support-section";
import { SECTIONS, SettingsNav, SettingsNavPills, type SectionId } from "@/components/settings/nav";

type SettingsSearch = { section: SectionId };

const SECTION_IDS = SECTIONS.map((s) => s.id);

function isSectionId(v: unknown): v is SectionId {
  return typeof v === "string" && (SECTION_IDS as string[]).includes(v);
}

export const Route = createFileRoute("/_app/settings/")({
  head: () => ({ meta: [{ title: "Settings — DocTutor" }] }),
  validateSearch: (search: Record<string, unknown>): SettingsSearch => ({
    section: isSectionId(search.section) ? search.section : "profile",
  }),
  component: SettingsPage,
});

const SECTION_VIEWS: Record<SectionId, () => React.ReactNode> = {
  profile: () => <ProfileSection />,
  account: () => <AccountSection />,
  appearance: () => <AppearanceSection />,
  ai: () => <AISection />,
  study: () => <StudySection />,
  notifications: () => <NotificationsSection />,
  security: () => <SecuritySection />,
  storage: () => <StorageSection />,
  subscription: () => <SubscriptionSection />,
  support: () => <SupportSection />,
  about: () => <AboutSection />,
};

function SettingsPage() {
  const { section } = Route.useSearch();
  const navigate = useNavigate();

  const select = useCallback(
    (id: SectionId) => {
      navigate({ to: "/settings", search: { section: id } });
      // Bring the content into view on mobile where nav sits above content.
      if (typeof window !== "undefined" && window.innerWidth < 1024) {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    },
    [navigate],
  );

  const current = SECTIONS.find((s) => s.id === section) ?? SECTIONS[0];
  const View = SECTION_VIEWS[current.id];

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      {/* Page header */}
      <header className="flex items-start gap-4">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-primary text-primary-foreground shadow-sm">
          <SlidersHorizontal className="h-6 w-6" />
        </span>
        <div>
          <h1 className="font-display text-3xl leading-tight sm:text-4xl">
            Settings &amp; Preferences
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage your profile, appearance, AI behaviour and more.
            <span className="ml-1.5 inline-flex items-center gap-1 rounded-full bg-accent/12 px-2 py-0.5 text-xs font-medium text-accent">
              Changes autosave
            </span>
          </p>
        </div>
      </header>

      {/* Mobile pill nav */}
      <SettingsNavPills active={current.id} onSelect={select} />

      {/* Two-column layout: sticky rail + content */}
      <div className="grid gap-8 lg:grid-cols-[240px_minmax(0,1fr)]">
        <aside className="hidden lg:block">
          <div className="sticky top-24 rounded-2xl border border-border/60 bg-card p-2 shadow-sm">
            <SettingsNav active={current.id} onSelect={select} />
          </div>
        </aside>

        {/* Keyed so switching sections replays the entrance animation. */}
        <section
          key={current.id}
          className="min-w-0 animate-in fade-in slide-in-from-bottom-2 duration-300"
        >
          <View />
        </section>
      </div>
    </div>
  );
}
