"use client";

import { useMemo } from "react";
import { Clock, NotebookPen, Pin, Share2, Star } from "lucide-react";
import type { NoteListRow } from "./types";

/**
 * Dashboard strip above the workspace. Derived entirely from the ["notes"]
 * list query — no extra requests.
 */
export function NoteStatsStrip({
  notes,
  loading,
}: {
  notes: NoteListRow[] | undefined;
  loading: boolean;
}) {
  const stats = useMemo(() => {
    const list = (notes ?? []).filter((n) => !n.is_archived);
    const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    return [
      { label: "Total Notes", value: list.length, icon: NotebookPen },
      {
        label: "Recent (7d)",
        value: list.filter((n) => new Date(n.last_edited_at).getTime() > weekAgo).length,
        icon: Clock,
      },
      { label: "Favorites", value: list.filter((n) => n.is_favorite).length, icon: Star },
      { label: "Pinned", value: list.filter((n) => n.is_pinned).length, icon: Pin },
      { label: "Shared", value: list.filter((n) => n.share_token).length, icon: Share2 },
    ];
  }, [notes]);

  return (
    <div className="touch-scroll -mx-3 mb-3 flex gap-2 overflow-x-auto px-3 pb-1 sm:mx-0 sm:grid sm:grid-cols-3 sm:px-0 lg:grid-cols-5 lg:gap-3">
      {stats.map(({ label, value, icon: Icon }) => (
        <div
          key={label}
          className="glass flex min-w-[138px] items-center gap-3 rounded-2xl px-3.5 py-2.5 shadow-sm sm:min-w-0"
        >
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-accent/10">
            <Icon className="h-4 w-4 text-accent" />
          </span>
          <div className="min-w-0">
            {loading ? (
              <div className="skeleton-shimmer mb-1 h-4 w-8 rounded" />
            ) : (
              <p className="font-display text-lg leading-none">{value}</p>
            )}
            <p className="truncate text-[10px] tracking-wide text-muted-foreground uppercase">
              {label}
            </p>
          </div>
        </div>
      ))}
    </div>
  );
}
