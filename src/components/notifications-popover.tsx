import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { formatDistanceToNow, isToday } from "date-fns";
import {
  Bell,
  BellOff,
  CheckCheck,
  FileText,
  Layers,
  Loader2,
  RefreshCw,
  Sparkles,
  Trophy,
  Wand2,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useNotifications, type NotificationRow } from "@/hooks/use-notifications";
import { cn } from "@/lib/utils";

// Icon + tint per notification type (the DB trigger sets `type`).
const TYPE_META: Record<string, { icon: LucideIcon; tint: string }> = {
  document: { icon: FileText, tint: "bg-sky-500/15 text-sky-600 dark:text-sky-400" },
  quiz: { icon: Wand2, tint: "bg-violet-500/15 text-violet-600 dark:text-violet-400" },
  trophy: { icon: Trophy, tint: "bg-amber-500/15 text-amber-600 dark:text-amber-400" },
  flashcards: { icon: Layers, tint: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400" },
  system: { icon: Sparkles, tint: "bg-accent/15 text-accent" },
};

const COLLAPSED_COUNT = 6;

export function NotificationsBell({ className }: { className?: string }) {
  const [open, setOpen] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const navigate = useNavigate();
  const {
    notifications,
    isLoading,
    isError,
    refetch,
    unreadCount,
    markRead,
    markAllRead,
    isMarkingAll,
  } = useNotifications();

  const today = notifications.filter((n) => isToday(new Date(n.created_at)));
  const earlier = notifications.filter((n) => !isToday(new Date(n.created_at)));
  const visible = showAll ? notifications.length : COLLAPSED_COUNT;

  function onNotificationClick(n: NotificationRow) {
    if (!n.is_read) markRead(n.id);
    if (n.link) {
      setOpen(false);
      // Trigger links are app paths like /quizzes/<id> or /flashcards?deck=<id>.
      const [path, query] = n.link.split("?");
      navigate({
        to: path,
        search: query ? Object.fromEntries(new URLSearchParams(query)) : undefined,
      });
    }
  }

  return (
    <Popover
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (!o) setShowAll(false);
      }}
    >
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" aria-label="Notifications" className={className}>
          <Bell className="h-5 w-5" />
          {unreadCount > 0 && (
            <>
              <span
                aria-hidden
                className="absolute right-1 top-1 grid h-4 min-w-4 animate-in zoom-in-50 place-items-center rounded-full bg-destructive px-1 text-[10px] font-semibold leading-none text-destructive-foreground"
              >
                {unreadCount > 9 ? "9+" : unreadCount}
              </span>
              <span className="sr-only">{unreadCount} unread notifications</span>
            </>
          )}
        </Button>
      </PopoverTrigger>

      <PopoverContent align="end" sideOffset={8} className="w-[380px] max-w-[calc(100vw-2rem)] p-0">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <p className="font-display text-sm font-semibold">Notifications</p>
          {unreadCount > 0 && (
            <Button
              variant="ghost"
              size="sm"
              className="h-7 gap-1.5 px-2 text-xs text-muted-foreground hover:text-foreground"
              onClick={() => markAllRead()}
              disabled={isMarkingAll}
            >
              {isMarkingAll ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <CheckCheck className="h-3.5 w-3.5" />
              )}
              Mark all as read
            </Button>
          )}
        </div>

        {/* Body */}
        <div className="max-h-[420px] overflow-y-auto overscroll-contain">
          {isLoading ? (
            <div className="space-y-3 p-4">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="flex animate-pulse gap-3">
                  <div className="h-9 w-9 shrink-0 rounded-full bg-muted" />
                  <div className="flex-1 space-y-2 py-0.5">
                    <div className="h-3 w-2/5 rounded bg-muted" />
                    <div className="h-3 w-4/5 rounded bg-muted" />
                  </div>
                </div>
              ))}
            </div>
          ) : isError ? (
            <div className="flex flex-col items-center gap-3 px-6 py-10 text-center">
              <span className="grid h-12 w-12 place-items-center rounded-full bg-destructive/10">
                <BellOff className="h-5 w-5 text-destructive" />
              </span>
              <div>
                <p className="text-sm font-medium">Couldn't load notifications</p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Check your connection and try again.
                </p>
              </div>
              <Button variant="outline" size="sm" onClick={() => refetch()}>
                <RefreshCw className="mr-1.5 h-3.5 w-3.5" /> Retry
              </Button>
            </div>
          ) : notifications.length === 0 ? (
            <div className="flex flex-col items-center px-6 py-12 text-center">
              <span className="grid h-14 w-14 place-items-center rounded-2xl bg-accent/10">
                <Bell className="h-6 w-6 text-accent" />
              </span>
              <p className="mt-4 font-display text-sm font-semibold">You're all caught up</p>
              <p className="mt-1 max-w-[240px] text-xs leading-relaxed text-muted-foreground">
                Upload a document, generate a quiz, or finish a study session — updates will land
                here.
              </p>
            </div>
          ) : (
            <div className="py-1">
              {today.length > 0 && (
                <NotificationGroup
                  label="Today"
                  items={today.slice(0, visible)}
                  onClick={onNotificationClick}
                />
              )}
              {earlier.length > 0 && visible - today.length > 0 && (
                <NotificationGroup
                  label="Earlier"
                  items={earlier.slice(0, Math.max(0, visible - today.length))}
                  onClick={onNotificationClick}
                />
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        {!isLoading && !isError && notifications.length > COLLAPSED_COUNT && !showAll && (
          <div className="border-t border-border p-1.5">
            <Button
              variant="ghost"
              size="sm"
              className="w-full text-xs text-muted-foreground hover:text-foreground"
              onClick={() => setShowAll(true)}
            >
              View all notifications
            </Button>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}

function NotificationGroup({
  label,
  items,
  onClick,
}: {
  label: string;
  items: NotificationRow[];
  onClick: (n: NotificationRow) => void;
}) {
  if (items.length === 0) return null;
  return (
    <div>
      <p className="px-4 pb-1 pt-2.5 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
        {label}
      </p>
      {items.map((n) => {
        const meta = TYPE_META[n.type] ?? TYPE_META.system;
        const Icon = meta.icon;
        return (
          <button
            key={n.id}
            type="button"
            onClick={() => onClick(n)}
            className={cn(
              "flex w-full items-start gap-3 px-4 py-2.5 text-left transition-colors hover:bg-muted/60",
              !n.is_read && "bg-accent/[0.06]",
            )}
          >
            <span
              className={cn(
                "mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-full",
                meta.tint,
              )}
            >
              <Icon className="h-4 w-4" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex items-baseline justify-between gap-2">
                <span
                  className={cn(
                    "truncate text-sm",
                    n.is_read ? "font-normal text-foreground/80" : "font-semibold",
                  )}
                >
                  {n.title}
                </span>
                <span className="shrink-0 text-[11px] text-muted-foreground">
                  {formatDistanceToNow(new Date(n.created_at), { addSuffix: true })}
                </span>
              </span>
              <span className="mt-0.5 line-clamp-2 block text-xs leading-relaxed text-muted-foreground">
                {n.body}
              </span>
            </span>
            {!n.is_read && (
              <span aria-hidden className="mt-2 h-2 w-2 shrink-0 rounded-full bg-accent" />
            )}
          </button>
        );
      })}
    </div>
  );
}
