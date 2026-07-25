import { useMemo } from "react";
import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  BarChart3,
  BookMarked,
  Brain,
  CalendarCheck,
  ChevronsUpDown,
  Clock,
  CreditCard,
  FileText,
  Folder,
  LayoutDashboard,
  Layers,
  LogOut,
  MessagesSquare,
  Network,
  NotebookPen,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  Star,
  User,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { BrandMark, BrandWordmark } from "@/components/brand";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { usePreferences } from "@/lib/use-preferences";
import { cn } from "@/lib/utils";

/*
 * App sidebar — clean SaaS layout (Notion/Linear-style).
 *
 * Structure: fixed brand header → scrollable, vertically-centered nav (thin
 * custom scrollbar) → fixed profile footer. 280px expanded, 80px collapsed
 * (icons + tooltips). Every nav item is one strict row:
 * [icon 18px] --12px-- [label, flex-1] [badge, right-aligned].
 */

type NavItem = {
  label: string;
  icon: LucideIcon;
  to?: string;
  /** Search params to attach to the link (settings sections). */
  search?: Record<string, string>;
  /** Static or query-driven badge text. */
  badge?: string | ((counts: Counts) => string | null);
  /** Item exists in the IA but the page isn't built yet. */
  soon?: boolean;
};

type NavSection = { heading: string; items: NavItem[] };

type Counts = { flashcards: number; quizzes: number };

const SECTIONS: NavSection[] = [
  {
    heading: "Main",
    items: [
      { label: "Dashboard", icon: LayoutDashboard, to: "/dashboard" },
      { label: "Documents", icon: FileText, to: "/documents" },
      { label: "AI Chat", icon: MessagesSquare, to: "/chat" },
      { label: "Notes", icon: NotebookPen, to: "/notes" },
    ],
  },
  {
    heading: "Study",
    items: [
      {
        label: "Flashcards",
        icon: Layers,
        to: "/flashcards",
        badge: (c) => (c.flashcards > 0 ? String(c.flashcards) : null),
      },
      {
        label: "Quizzes",
        icon: Brain,
        to: "/quizzes",
        badge: (c) => (c.quizzes > 0 ? `${c.quizzes} New` : null),
      },
      { label: "Mind Maps", icon: Network, soon: true },
      { label: "Revision Hub", icon: BookMarked, badge: "Today", soon: true },
      { label: "Study Planner", icon: CalendarCheck, soon: true },
      { label: "Analytics", icon: BarChart3, to: "/quizzes" },
    ],
  },
  {
    heading: "Workspace",
    items: [
      { label: "Favorites", icon: Star, soon: true },
      { label: "Recent Files", icon: Clock, to: "/documents" },
      { label: "Folders", icon: Folder, soon: true },
    ],
  },
  {
    heading: "Account",
    items: [
      { label: "Profile", icon: User, to: "/settings", search: { section: "profile" } },
      { label: "Settings", icon: Settings, to: "/settings", search: { section: "appearance" } },
    ],
  },
];

function initialsOf(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return name.slice(0, 2).toUpperCase();
}

export function AppSidebar({
  mobileOpen,
  onMobileOpenChange,
}: {
  mobileOpen: boolean;
  onMobileOpenChange: (open: boolean) => void;
}) {
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const { prefs, update } = usePreferences();
  const collapsed = prefs.sidebarCollapsed;

  const profile = useQuery({
    queryKey: ["profile", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data } = await supabase
        .from("profiles")
        .select("display_name")
        .eq("id", user!.id)
        .maybeSingle();
      return data;
    },
  });

  // Lightweight head-count queries powering the nav badges.
  const badgeCounts = useQuery({
    queryKey: ["sidebar-badges", user?.id],
    enabled: !!user,
    staleTime: 60_000,
    queryFn: async (): Promise<Counts> => {
      const [cards, quizzes] = await Promise.all([
        supabase.from("flashcards").select("id", { count: "exact", head: true }),
        supabase.from("quizzes").select("id", { count: "exact", head: true }),
      ]);
      return { flashcards: cards.count ?? 0, quizzes: quizzes.count ?? 0 };
    },
  });
  const counts: Counts = badgeCounts.data ?? { flashcards: 0, quizzes: 0 };

  const name = profile.data?.display_name ?? user?.email?.split("@")[0] ?? "User";
  const initials = initialsOf(name);

  async function signOut() {
    await supabase.auth.signOut();
    navigate({ to: "/" });
  }

  const activePath = location.pathname;

  return (
    <TooltipProvider delayDuration={80}>
      <aside
        aria-label="Sidebar navigation"
        className={cn(
          "fixed inset-y-0 left-0 z-40 hidden h-dvh flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground shadow-sm transition-[width] duration-300 ease-in-out lg:flex",
          collapsed ? "w-20" : "w-[280px]",
        )}
      >
        {/* ══ Fixed header: brand ═════════════════════════════════════ */}
        <div
          className={cn("shrink-0 border-b border-sidebar-border/60", collapsed ? "px-3" : "px-5")}
        >
          {/* Brand row */}
          <div className={cn("flex items-center py-4", collapsed ? "flex-col gap-2" : "gap-2.5")}>
            <Link
              to="/dashboard"
              className="group/brand flex min-w-0 flex-1 items-center gap-2.5"
              aria-label="DocTutor dashboard"
            >
              <BrandMark size="lg" />
              {!collapsed && (
                <span className="min-w-0">
                  <BrandWordmark className="block truncate text-lg leading-tight" />
                  <span className="block truncate text-[11px] font-medium tracking-wide text-muted-foreground">
                    AI Learning Platform
                  </span>
                </span>
              )}
            </Link>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => update({ sidebarCollapsed: !collapsed })}
                  aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
                  aria-expanded={!collapsed}
                  className="shrink-0 text-muted-foreground hover:text-foreground"
                >
                  {collapsed ? (
                    <PanelLeftOpen className="h-4 w-4" />
                  ) : (
                    <PanelLeftClose className="h-4 w-4" />
                  )}
                </Button>
              </TooltipTrigger>
              <TooltipContent side="right">{collapsed ? "Expand" : "Collapse"}</TooltipContent>
            </Tooltip>
          </div>
        </div>

        {/* ══ Scrollable nav — the only region that scrolls ═══════════ */}
        <nav
          className={cn(
            "sidebar-scroll flex min-h-0 flex-1 flex-col py-2",
            collapsed ? "px-3" : "px-4",
          )}
          aria-label="Primary"
        >
          <div>
            {SECTIONS.map((section, si) => (
              <div key={section.heading} className={cn(si > 0 && "mt-4")}>
                {!collapsed ? (
                  <p className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground/70">
                    {section.heading}
                  </p>
                ) : (
                  si > 0 && (
                    <div aria-hidden className="mx-auto mb-2.5 h-px w-8 bg-sidebar-border" />
                  )
                )}
                <ul className="flex flex-col gap-1">
                  {section.items.map((item) => (
                    <li key={`${section.heading}-${item.label}`}>
                      <SidebarItem
                        item={item}
                        collapsed={collapsed}
                        counts={counts}
                        activePath={activePath}
                      />
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </nav>

        {/* ══ Fixed footer: profile ═══════════════════════════════════ */}
        <div className="shrink-0 border-t border-sidebar-border/60">
          <div className={cn("p-3", collapsed ? "px-3" : "px-4")}>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  aria-label="Open profile menu"
                  className={cn(
                    "flex h-14 w-full items-center gap-3 rounded-xl px-2 text-left outline-none transition-all duration-200 hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-ring",
                    collapsed && "justify-center px-0",
                  )}
                >
                  <Avatar className="h-9 w-9 shrink-0 border border-sidebar-border">
                    <AvatarFallback className="bg-primary text-xs font-semibold text-primary-foreground">
                      {initials}
                    </AvatarFallback>
                  </Avatar>
                  {!collapsed && (
                    <>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold leading-tight">
                          {name}
                        </span>
                        <span className="mt-1 inline-block rounded-full bg-muted px-2 py-px text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                          Free Plan
                        </span>
                      </span>
                      <ChevronsUpDown className="h-4 w-4 shrink-0 text-muted-foreground" />
                    </>
                  )}
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                side="top"
                align={collapsed ? "start" : "center"}
                className="w-56"
              >
                <DropdownMenuLabel className="flex flex-col">
                  <span className="truncate font-medium">{name}</span>
                  <span className="truncate text-xs font-normal text-muted-foreground">
                    {user?.email}
                  </span>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onSelect={() => navigate({ to: "/settings", search: { section: "profile" } })}
                >
                  <User className="mr-2 h-4 w-4" /> Profile
                </DropdownMenuItem>
                <DropdownMenuItem
                  onSelect={() => navigate({ to: "/settings", search: { section: "account" } })}
                >
                  <Settings className="mr-2 h-4 w-4" /> Settings
                </DropdownMenuItem>
                <DropdownMenuItem
                  onSelect={() =>
                    navigate({ to: "/settings", search: { section: "subscription" } })
                  }
                >
                  <CreditCard className="mr-2 h-4 w-4" /> Upgrade
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onSelect={signOut}
                  className="text-destructive focus:text-destructive"
                >
                  <LogOut className="mr-2 h-4 w-4" /> Logout
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </aside>

      <Sheet open={mobileOpen} onOpenChange={onMobileOpenChange}>
        <SheetContent
          side="left"
          className="flex w-[min(88vw,320px)] max-w-none flex-col gap-0 border-sidebar-border bg-sidebar p-0 text-sidebar-foreground lg:hidden"
        >
          <SheetTitle className="sr-only">Application navigation</SheetTitle>

          <div className="shrink-0 border-b border-sidebar-border/60 px-4 pr-14">
            <Link
              to="/dashboard"
              onClick={() => onMobileOpenChange(false)}
              className="group/brand flex min-w-0 items-center gap-2.5 py-4"
              aria-label="DocTutor dashboard"
            >
              <BrandMark size="lg" />
              <span className="min-w-0">
                <BrandWordmark className="block truncate text-lg leading-tight" />
                <span className="block truncate text-[11px] font-medium tracking-wide text-muted-foreground">
                  AI Learning Platform
                </span>
              </span>
            </Link>
          </div>

          <nav
            className="sidebar-scroll touch-scroll min-h-0 flex-1 px-3 py-3"
            aria-label="Primary"
          >
            {SECTIONS.map((section, si) => (
              <div key={section.heading} className={cn(si > 0 && "mt-4")}>
                <p className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground/70">
                  {section.heading}
                </p>
                <ul className="flex flex-col gap-1">
                  {section.items.map((item) => (
                    <li key={`${section.heading}-${item.label}`}>
                      <SidebarItem
                        item={item}
                        collapsed={false}
                        counts={counts}
                        activePath={activePath}
                        onNavigate={() => onMobileOpenChange(false)}
                      />
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>

          <div className="mobile-safe-bottom shrink-0 border-t border-sidebar-border/60 p-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onMobileOpenChange(false);
                  navigate({ to: "/settings", search: { section: "profile" } });
                }}
                className="flex min-h-14 min-w-0 flex-1 items-center gap-3 rounded-xl px-2 text-left outline-none transition-colors hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Avatar className="h-10 w-10 shrink-0 border border-sidebar-border">
                  <AvatarFallback className="bg-primary text-xs font-semibold text-primary-foreground">
                    {initials}
                  </AvatarFallback>
                </Avatar>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold leading-tight">{name}</span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {user?.email}
                  </span>
                </span>
              </button>
              <Button
                variant="ghost"
                size="icon"
                onClick={signOut}
                aria-label="Sign out"
                className="shrink-0 text-muted-foreground hover:text-destructive"
              >
                <LogOut className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </SheetContent>
      </Sheet>
    </TooltipProvider>
  );
}

/* ── Nav item ─────────────────────────────────────────────────────────── */

function SidebarItem({
  item,
  collapsed,
  counts,
  activePath,
  onNavigate,
}: {
  item: NavItem;
  collapsed: boolean;
  counts: Counts;
  activePath: string;
  onNavigate?: () => void;
}) {
  // Aliased items (Analytics, Recent Files point at existing routes) never
  // light up — only the canonical item for a path shows as active.
  const active = useMemo(() => {
    if (!item.to) return false;
    if (["Analytics", "Recent Files", "Profile"].includes(item.label)) return false;
    return activePath.startsWith(item.to);
  }, [item, activePath]);

  const badge = typeof item.badge === "function" ? item.badge(counts) : (item.badge ?? null);
  const badgeText = badge ?? (item.soon ? "Soon" : null);

  // One strict row: [icon] 12px [label flex-1] [badge right].
  const inner = (
    <>
      <span
        aria-hidden
        className={cn(
          "absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-accent transition-opacity duration-200",
          active ? "opacity-100" : "opacity-0",
        )}
      />
      <item.icon
        className={cn(
          "h-[18px] w-[18px] shrink-0 transition-colors duration-200",
          active ? "text-accent" : "text-muted-foreground group-hover:text-foreground",
        )}
      />
      {!collapsed && (
        <>
          <span className={cn("min-w-0 flex-1 truncate text-left", active && "font-semibold")}>
            {item.label}
          </span>
          {badgeText && (
            <span
              className={cn(
                "ml-auto shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold leading-none",
                active
                  ? "bg-accent/20 text-accent"
                  : item.soon && !badge
                    ? "border border-border/60 text-muted-foreground/70"
                    : "bg-muted text-muted-foreground",
              )}
            >
              {badgeText}
            </span>
          )}
        </>
      )}
    </>
  );

  const itemClass = cn(
    "group relative flex h-11 w-full items-center gap-3 rounded-xl text-[15px] font-medium transition-colors duration-200",
    collapsed ? "justify-center px-0" : "px-3",
    active
      ? "bg-sidebar-accent text-sidebar-accent-foreground shadow-sm"
      : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground",
  );

  const node = item.to ? (
    <Link
      to={item.to}
      {...(item.search ? { search: item.search } : {})}
      className={itemClass}
      aria-current={active ? "page" : undefined}
      onClick={onNavigate}
    >
      {inner}
    </Link>
  ) : (
    <button
      type="button"
      onClick={() => {
        toast.info(`${item.label} — coming soon`);
        onNavigate?.();
      }}
      className={itemClass}
    >
      {inner}
    </button>
  );

  if (!collapsed) return node;

  return (
    <Tooltip>
      <TooltipTrigger asChild>{node}</TooltipTrigger>
      <TooltipContent side="right" className="flex items-center gap-2">
        {item.label}
        {badgeText && (
          <span className="rounded-full bg-primary-foreground/20 px-1.5 py-0.5 text-[10px]">
            {badgeText}
          </span>
        )}
      </TooltipContent>
    </Tooltip>
  );
}
