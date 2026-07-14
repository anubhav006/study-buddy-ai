import type { LucideIcon } from "lucide-react";
import {
  Bell,
  CreditCard,
  Database,
  FileText,
  KeyRound,
  LifeBuoy,
  Palette,
  ShieldCheck,
  Sparkles,
  Target,
  UserRound,
} from "lucide-react";
import { cn } from "@/lib/utils";

export type SectionId =
  | "profile"
  | "account"
  | "appearance"
  | "ai"
  | "study"
  | "notifications"
  | "security"
  | "storage"
  | "subscription"
  | "support"
  | "about";

export const SECTIONS: { id: SectionId; label: string; icon: LucideIcon }[] = [
  { id: "profile", label: "Profile", icon: UserRound },
  { id: "account", label: "Account", icon: KeyRound },
  { id: "appearance", label: "Appearance", icon: Palette },
  { id: "ai", label: "AI Preferences", icon: Sparkles },
  { id: "study", label: "Study", icon: Target },
  { id: "notifications", label: "Notifications", icon: Bell },
  { id: "security", label: "Privacy & Security", icon: ShieldCheck },
  { id: "storage", label: "Storage & Data", icon: Database },
  { id: "subscription", label: "Subscription", icon: CreditCard },
  { id: "support", label: "Support", icon: LifeBuoy },
  { id: "about", label: "About", icon: FileText },
];

/** Vertical navigation used on the desktop left rail. */
export function SettingsNav({
  active,
  onSelect,
}: {
  active: SectionId;
  onSelect: (id: SectionId) => void;
}) {
  return (
    <nav className="space-y-1">
      {SECTIONS.map((s) => {
        const Icon = s.icon;
        const isActive = active === s.id;
        return (
          <button
            key={s.id}
            type="button"
            onClick={() => onSelect(s.id)}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-all",
              isActive
                ? "bg-sidebar-accent text-sidebar-accent-foreground shadow-sm"
                : "text-muted-foreground hover:bg-sidebar-accent/50 hover:text-foreground",
            )}
          >
            <Icon
              className={cn("h-4 w-4 shrink-0 transition-colors", isActive ? "text-accent" : "")}
            />
            <span className="truncate">{s.label}</span>
          </button>
        );
      })}
    </nav>
  );
}

/** Horizontal scroll-pill navigation for narrow screens. */
export function SettingsNavPills({
  active,
  onSelect,
}: {
  active: SectionId;
  onSelect: (id: SectionId) => void;
}) {
  return (
    <div className="-mx-6 flex gap-2 overflow-x-auto px-6 pb-1 lg:hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {SECTIONS.map((s) => {
        const Icon = s.icon;
        const isActive = active === s.id;
        return (
          <button
            key={s.id}
            type="button"
            onClick={() => onSelect(s.id)}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "inline-flex shrink-0 items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium transition-all",
              isActive
                ? "border-transparent bg-primary text-primary-foreground shadow"
                : "border-border bg-card text-muted-foreground hover:text-foreground",
            )}
          >
            <Icon className="h-4 w-4" />
            {s.label}
          </button>
        );
      })}
    </div>
  );
}
