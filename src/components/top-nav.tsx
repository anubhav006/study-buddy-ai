import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  FileUp,
  HelpCircle,
  Keyboard,
  Layers,
  LogOut,
  Moon,
  Network,
  NotebookPen,
  Plus,
  Search,
  Settings,
  Sun,
  User,
  Wand2,
} from "lucide-react";
import { toast } from "sonner";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { NotificationsBell } from "@/components/notifications-popover";
import { BrandMark, BrandWordmark } from "@/components/brand";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { useTheme } from "@/hooks/use-theme";
import { cn } from "@/lib/utils";

function initialsOf(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return name.slice(0, 2).toUpperCase();
}

const isMac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform ?? "");
const MOD_KEY = isMac ? "⌘" : "Ctrl";

export function TopNav() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { theme, toggle } = useTheme();
  const [scrolled, setScrolled] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);

  // Subtle shadow once the content scrolls beneath the sticky bar.
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Global shortcuts: Mod+K focuses search, Mod+/ opens the shortcut list.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey)) return;
      if (e.key === "k" || e.key === "K") {
        e.preventDefault();
        searchRef.current?.focus();
        searchRef.current?.select();
      } else if (e.key === "/") {
        e.preventDefault();
        setShortcutsOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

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

  // "+ Create → New Note": insert immediately and land in the editor.
  const createNote = useMutation({
    mutationFn: async () => {
      if (!user) throw new Error("Not signed in");
      const { data, error } = await supabase
        .from("notes")
        .insert({ user_id: user.id, title: "Untitled note" })
        .select("id")
        .single();
      if (error) throw error;
      return data.id as string;
    },
    onSuccess: (id) => {
      qc.invalidateQueries({ queryKey: ["notes"] });
      navigate({ to: "/notes", search: { note: id } });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Couldn't create the note"),
  });

  const name = profile.data?.display_name ?? user?.email?.split("@")[0] ?? "User";
  const initials = initialsOf(name);

  async function signOut() {
    await supabase.auth.signOut();
    navigate({ to: "/" });
  }

  const iconBtn =
    "relative text-foreground/70 transition-all hover:scale-110 hover:text-foreground hover:bg-accent/10";

  return (
    <header
      className={cn(
        "sticky top-0 z-40 h-[70px] border-b border-border bg-card/80 backdrop-blur-md transition-shadow duration-300",
        scrolled ? "shadow-md" : "shadow-none",
      )}
    >
      <div className="flex h-full items-center gap-3 px-4 md:px-6">
        {/* Brand — only on mobile, where the sidebar is hidden. */}
        <Link to="/dashboard" className="group/brand flex items-center gap-2 md:hidden">
          <BrandMark size="sm" />
          <BrandWordmark className="text-lg" />
        </Link>

        {/* Left — search. Expands slightly on focus; Mod+K focuses it. */}
        <form
          onSubmit={(e) => e.preventDefault()}
          role="search"
          className="relative hidden max-w-sm flex-1 items-center transition-all duration-300 focus-within:max-w-md sm:flex"
        >
          <Search className="pointer-events-none absolute left-3 h-4 w-4 text-muted-foreground" />
          <Input
            ref={searchRef}
            type="search"
            aria-label="Search documents, flashcards, quizzes"
            placeholder="Search documents, flashcards, quizzes..."
            className="h-10 rounded-full border-transparent bg-muted/60 pl-9 pr-16 shadow-none focus-visible:bg-card focus-visible:ring-2 focus-visible:ring-ring"
          />
          <kbd
            aria-hidden
            className="pointer-events-none absolute right-3 hidden items-center gap-0.5 rounded border border-border bg-muted px-1.5 py-0.5 font-sans text-[11px] font-medium text-muted-foreground md:flex"
          >
            {MOD_KEY} K
          </kbd>
        </form>

        {/* Right — actions. */}
        <div className="ml-auto flex items-center gap-1 sm:gap-2">
          {/* + Create */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                size="sm"
                className="h-9 gap-1.5 rounded-full px-3 shadow-sm transition-transform hover:scale-[1.03] sm:px-4"
              >
                <Plus className="h-4 w-4" />
                <span className="hidden sm:inline">Create</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">
                Create something new
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={() => navigate({ to: "/documents" })}>
                <FileUp className="mr-2 h-4 w-4 text-sky-500" /> Upload Document
              </DropdownMenuItem>
              <DropdownMenuItem
                disabled={createNote.isPending}
                onSelect={(e) => {
                  e.preventDefault();
                  createNote.mutate();
                }}
              >
                <NotebookPen className="mr-2 h-4 w-4 text-emerald-500" />
                {createNote.isPending ? "Creating note…" : "New Note"}
              </DropdownMenuItem>
              <DropdownMenuItem
                onSelect={() => navigate({ to: "/quizzes", search: { new: true } })}
              >
                <Wand2 className="mr-2 h-4 w-4 text-violet-500" /> Generate Quiz
              </DropdownMenuItem>
              <DropdownMenuItem
                onSelect={() => navigate({ to: "/flashcards", search: { new: true } })}
              >
                <Layers className="mr-2 h-4 w-4 text-amber-500" /> Create Flashcards
              </DropdownMenuItem>
              <DropdownMenuItem
                onSelect={() => {
                  navigate({ to: "/notes", search: {} });
                  toast.info("Open a note, then use AI Tools → Mind Map to generate one.");
                }}
              >
                <Network className="mr-2 h-4 w-4 text-rose-500" /> Generate Mind Map
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <NotificationsBell className={iconBtn} />

          <Button
            variant="ghost"
            size="icon"
            onClick={toggle}
            aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            className={iconBtn}
          >
            {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
          </Button>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                aria-label="Open user menu"
                className="ml-1 rounded-full outline-none ring-offset-background transition-transform hover:scale-105 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              >
                <Avatar className="h-9 w-9 border border-border">
                  <AvatarFallback className="bg-primary text-sm font-semibold text-primary-foreground">
                    {initials}
                  </AvatarFallback>
                </Avatar>
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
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
                <User className="mr-2 h-4 w-4" /> My Profile
              </DropdownMenuItem>
              <DropdownMenuItem
                onSelect={() => navigate({ to: "/settings", search: { section: "appearance" } })}
              >
                <Settings className="mr-2 h-4 w-4" /> Settings
              </DropdownMenuItem>
              <DropdownMenuItem
                onSelect={(e) => {
                  e.preventDefault();
                  toggle();
                }}
              >
                {theme === "dark" ? (
                  <Sun className="mr-2 h-4 w-4" />
                ) : (
                  <Moon className="mr-2 h-4 w-4" />
                )}
                {theme === "dark" ? "Light Mode" : "Dark Mode"}
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => setShortcutsOpen(true)}>
                <Keyboard className="mr-2 h-4 w-4" /> Keyboard Shortcuts
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => toast.info("Help & Support — coming soon")}>
                <HelpCircle className="mr-2 h-4 w-4" /> Help &amp; Support
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onSelect={signOut}
                className="text-destructive focus:text-destructive"
              >
                <LogOut className="mr-2 h-4 w-4" /> Sign Out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <ShortcutsDialog open={shortcutsOpen} onOpenChange={setShortcutsOpen} />
    </header>
  );
}

const SHORTCUTS: { keys: string[]; label: string }[] = [
  { keys: [MOD_KEY, "K"], label: "Focus search" },
  { keys: [MOD_KEY, "/"], label: "Show keyboard shortcuts" },
  { keys: ["Esc"], label: "Close menus and dialogs" },
];

function ShortcutsDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-display">
            <Keyboard className="h-5 w-5 text-accent" /> Keyboard Shortcuts
          </DialogTitle>
          <DialogDescription>Move faster around DocTutor.</DialogDescription>
        </DialogHeader>
        <div className="space-y-1">
          {SHORTCUTS.map((s) => (
            <div
              key={s.label}
              className="flex items-center justify-between rounded-lg px-2 py-2 text-sm hover:bg-muted/60"
            >
              <span>{s.label}</span>
              <span className="flex gap-1">
                {s.keys.map((k) => (
                  <kbd
                    key={k}
                    className="rounded border border-border bg-muted px-1.5 py-0.5 font-sans text-[11px] font-medium text-muted-foreground"
                  >
                    {k}
                  </kbd>
                ))}
              </span>
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
