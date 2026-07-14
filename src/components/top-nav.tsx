import { useEffect, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  Bell,
  HelpCircle,
  LogOut,
  MessagesSquare,
  Moon,
  Search,
  Settings,
  Sun,
  User,
} from "lucide-react";
import { toast } from "sonner";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { useTheme } from "@/hooks/use-theme";
import { cn } from "@/lib/utils";

function initialsOf(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return name.slice(0, 2).toUpperCase();
}

export function TopNav() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { theme, toggle } = useTheme();
  const [scrolled, setScrolled] = useState(false);

  // Subtle shadow once the content scrolls beneath the sticky bar.
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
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
        <Link to="/dashboard" className="flex items-center gap-2 md:hidden">
          <span className="grid h-8 w-8 place-items-center rounded-md bg-primary text-primary-foreground">
            <MessagesSquare className="h-4 w-4" />
          </span>
          <span className="font-display text-lg">StudyAI</span>
        </Link>

        {/* Left — search. Expands slightly on focus. */}
        <form
          onSubmit={(e) => e.preventDefault()}
          role="search"
          className="relative hidden max-w-sm flex-1 items-center transition-all duration-300 focus-within:max-w-md sm:flex"
        >
          <Search className="pointer-events-none absolute left-3 h-4 w-4 text-muted-foreground" />
          <Input
            type="search"
            aria-label="Search documents, flashcards, quizzes"
            placeholder="Search documents, flashcards, quizzes..."
            className="h-10 rounded-full border-transparent bg-muted/60 pl-9 shadow-none focus-visible:bg-card focus-visible:ring-2 focus-visible:ring-ring"
          />
        </form>

        {/* Right — actions. */}
        <div className="ml-auto flex items-center gap-1 sm:gap-2">
          <Button variant="ghost" size="icon" aria-label="Notifications" className={iconBtn}>
            <Bell className="h-5 w-5" />
            <span
              aria-hidden
              className="absolute right-1.5 top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-destructive px-1 text-[10px] font-semibold leading-none text-destructive-foreground"
            >
              3
            </span>
            <span className="sr-only">3 unread notifications</span>
          </Button>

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
                <User className="mr-2 h-4 w-4" /> Profile
              </DropdownMenuItem>
              <DropdownMenuItem
                onSelect={() => navigate({ to: "/settings", search: { section: "appearance" } })}
              >
                <Settings className="mr-2 h-4 w-4" /> Settings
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
    </header>
  );
}
