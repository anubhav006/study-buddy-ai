"use client";

import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { formatDistanceToNow } from "date-fns";
import { Plus, Search, Sparkles, Star, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { cn } from "@/lib/utils";

type SortKey = "recent" | "alpha" | "due" | "reviewed";

type DeckRow = {
  id: string;
  title: string;
  created_at: string;
  is_favorite: boolean;
  subject: string | null;
  last_studied_at: string | null;
  flashcards: { count: number }[];
};

export function DeckSidebar({
  selectedDeckId,
  onSelect,
  createSignal = 0,
}: {
  selectedDeckId: string | null;
  onSelect: (id: string) => void;
  /** Incremented by the route to open the "create deck" dialog (top-nav deep link). */
  createSignal?: number;
}) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const today = new Date().toISOString().slice(0, 10);

  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<SortKey>("recent");
  const [subject, setSubject] = useState<string>("all");
  const [dialog, setDialog] = useState<null | "create" | "import">(null);

  // Top-nav "+ Create → Create Flashcards" bumps this counter.
  useEffect(() => {
    if (createSignal > 0) setDialog("create");
  }, [createSignal]);

  const decks = useQuery({
    queryKey: ["decks"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("flashcard_decks")
        .select("id, title, created_at, is_favorite, subject, last_studied_at, flashcards(count)")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as DeckRow[];
    },
  });

  // Cards due today + total reviews, grouped by deck, for badges and sorting.
  const meta = useQuery({
    queryKey: ["decks-meta", today],
    queryFn: async () => {
      const [due, reviews] = await Promise.all([
        supabase.from("flashcards").select("deck_id").lte("due_date", today),
        supabase.from("card_reviews").select("deck_id"),
      ]);
      const dueBy: Record<string, number> = {};
      for (const r of due.data ?? []) dueBy[r.deck_id] = (dueBy[r.deck_id] ?? 0) + 1;
      const revBy: Record<string, number> = {};
      for (const r of reviews.data ?? []) revBy[r.deck_id] = (revBy[r.deck_id] ?? 0) + 1;
      return { dueBy, revBy };
    },
  });

  const toggleFavorite = useMutation({
    mutationFn: async (d: DeckRow) => {
      const { error } = await supabase
        .from("flashcard_decks")
        .update({ is_favorite: !d.is_favorite })
        .eq("id", d.id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["decks"] }),
  });

  const subjects = useMemo(() => {
    const set = new Set<string>();
    for (const d of decks.data ?? []) if (d.subject) set.add(d.subject);
    return [...set].sort();
  }, [decks.data]);

  const rows = useMemo(() => {
    let list = [...(decks.data ?? [])];
    const q = search.trim().toLowerCase();
    if (q) list = list.filter((d) => d.title.toLowerCase().includes(q));
    if (subject !== "all") list = list.filter((d) => d.subject === subject);
    const dueBy = meta.data?.dueBy ?? {};
    const revBy = meta.data?.revBy ?? {};
    list.sort((a, b) => {
      switch (sort) {
        case "alpha":
          return a.title.localeCompare(b.title);
        case "due":
          return (dueBy[b.id] ?? 0) - (dueBy[a.id] ?? 0);
        case "reviewed":
          return (revBy[b.id] ?? 0) - (revBy[a.id] ?? 0);
        default:
          return b.created_at.localeCompare(a.created_at);
      }
    });
    return list;
  }, [decks.data, search, subject, sort, meta.data]);

  const favorites = rows.filter((d) => d.is_favorite);
  const recent = useMemo(
    () =>
      [...(decks.data ?? [])]
        .filter((d) => d.last_studied_at)
        .sort((a, b) => (b.last_studied_at ?? "").localeCompare(a.last_studied_at ?? ""))
        .slice(0, 3),
    [decks.data],
  );

  function cardCount(d: DeckRow) {
    return d.flashcards?.[0]?.count ?? 0;
  }
  function completion(d: DeckRow) {
    const total = cardCount(d);
    if (!total) return 0;
    const due = meta.data?.dueBy?.[d.id] ?? 0;
    return Math.round(((total - due) / total) * 100);
  }

  const renderDeck = (d: DeckRow) => {
    const total = cardCount(d);
    const due = meta.data?.dueBy?.[d.id] ?? 0;
    const pct = completion(d);
    const active = d.id === selectedDeckId;
    return (
      <button
        key={d.id}
        onClick={() => onSelect(d.id)}
        className={cn(
          "group w-full rounded-xl border p-3 text-left transition-all hover:-translate-y-0.5 hover:shadow-md",
          active ? "border-accent bg-accent/5 shadow-sm" : "border-border bg-card",
        )}
      >
        <div className="flex items-start justify-between gap-2">
          <span className="line-clamp-2 flex-1 text-sm font-medium leading-snug">{d.title}</span>
          <span
            role="button"
            tabIndex={0}
            aria-label={d.is_favorite ? "Unfavorite" : "Favorite"}
            onClick={(e) => {
              e.stopPropagation();
              toggleFavorite.mutate(d);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.stopPropagation();
                toggleFavorite.mutate(d);
              }
            }}
            className="grid h-11 w-11 shrink-0 place-items-center rounded text-muted-foreground hover:bg-muted hover:text-accent sm:h-8 sm:w-8"
          >
            <Star className={cn("h-4 w-4", d.is_favorite && "fill-accent text-accent")} />
          </span>
        </div>

        <div className="mt-2 flex items-center gap-2 text-[11px] text-muted-foreground">
          <span>{total} cards</span>
          {due > 0 && <Badge className="h-4 px-1.5 text-[10px]">{due} due</Badge>}
        </div>

        <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-muted">
          <div className="h-full rounded-full bg-accent" style={{ width: `${pct}%` }} />
        </div>
        <div className="mt-1 flex justify-between text-[10px] text-muted-foreground">
          <span>{pct}% caught up</span>
          {d.last_studied_at && (
            <span>{formatDistanceToNow(new Date(d.last_studied_at), { addSuffix: true })}</span>
          )}
        </div>
      </button>
    );
  };

  return (
    <div className="flex h-full flex-col gap-4">
      {/* Actions */}
      <div className="grid grid-cols-3 gap-2">
        <ActionBtn icon={Plus} label="Create" onClick={() => setDialog("create")} />
        <ActionBtn icon={Sparkles} label="AI Deck" onClick={() => navigate({ to: "/documents" })} />
        <ActionBtn icon={Upload} label="Import" onClick={() => setDialog("import")} />
      </div>

      {/* Search + sort + subject */}
      <div className="space-y-2">
        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search decks…"
            className="h-11 pl-8 text-base sm:h-9 sm:text-sm"
          />
        </div>
        <div className="flex gap-2">
          <Select value={sort} onValueChange={(v) => setSort(v as SortKey)}>
            <SelectTrigger className="h-11 flex-1 text-xs sm:h-8">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="recent">Recently Created</SelectItem>
              <SelectItem value="alpha">Alphabetical</SelectItem>
              <SelectItem value="due">Due Today</SelectItem>
              <SelectItem value="reviewed">Most Reviewed</SelectItem>
            </SelectContent>
          </Select>
          {subjects.length > 0 && (
            <Select value={subject} onValueChange={setSubject}>
              <SelectTrigger className="h-11 flex-1 text-xs sm:h-8">
                <SelectValue placeholder="Subject" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All subjects</SelectItem>
                {subjects.map((s) => (
                  <SelectItem key={s} value={s}>
                    {s}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>
      </div>

      {/* Lists */}
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto pr-1">
        {decks.isLoading ? (
          <div className="space-y-2">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-20 w-full rounded-xl" />
            ))}
          </div>
        ) : rows.length === 0 ? (
          <p className="px-1 py-6 text-center text-xs text-muted-foreground">No decks match.</p>
        ) : (
          <>
            {favorites.length > 0 && (
              <Section title="Favorites">{favorites.map(renderDeck)}</Section>
            )}
            {recent.length > 0 && !search && subject === "all" && (
              <Section title="Recently Studied">{recent.map(renderDeck)}</Section>
            )}
            <Section title="All Decks">{rows.map(renderDeck)}</Section>
          </>
        )}
      </div>

      <NewDeckDialog
        open={dialog !== null}
        mode={dialog ?? "create"}
        onClose={() => setDialog(null)}
        userId={user?.id}
        onCreated={(id) => {
          setDialog(null);
          qc.invalidateQueries({ queryKey: ["decks"] });
          onSelect(id);
        }}
      />
    </div>
  );
}

function ActionBtn({
  icon: Icon,
  label,
  onClick,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  onClick: () => void;
}) {
  return (
    <Button
      variant="outline"
      onClick={onClick}
      className="h-auto flex-col gap-1 rounded-xl py-2.5 text-[11px]"
    >
      <Icon className="h-4 w-4 text-accent" />
      {label}
    </Button>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="mb-1.5 px-1 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
        {title}
      </div>
      <div className="space-y-2">{children}</div>
    </div>
  );
}

// Parses "front | back" per line, or a JSON array of {front, back}.
function parseImport(text: string): { front: string; back: string }[] {
  const trimmed = text.trim();
  if (!trimmed) return [];
  if (trimmed.startsWith("[")) {
    try {
      const arr = JSON.parse(trimmed);
      if (Array.isArray(arr))
        return arr
          .filter((c) => c && typeof c.front === "string" && typeof c.back === "string")
          .map((c) => ({ front: c.front, back: c.back }));
    } catch {
      return [];
    }
  }
  return trimmed
    .split("\n")
    .map((line) => line.split(/\s*[|\t]\s*/))
    .filter((p) => p.length >= 2 && p[0].trim() && p[1].trim())
    .map((p) => ({ front: p[0].trim(), back: p.slice(1).join(" ").trim() }));
}

function NewDeckDialog({
  open,
  mode,
  onClose,
  userId,
  onCreated,
}: {
  open: boolean;
  mode: "create" | "import";
  onClose: () => void;
  userId?: string;
  onCreated: (id: string) => void;
}) {
  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState("");
  const [raw, setRaw] = useState("");

  const save = useMutation({
    mutationFn: async () => {
      if (!userId) throw new Error("Not signed in");
      if (!title.trim()) throw new Error("Give the deck a name");
      const cards = mode === "import" ? parseImport(raw) : [];
      if (mode === "import" && cards.length === 0)
        throw new Error('No cards found. Use "Front | Back" per line or a JSON array.');

      const { data: deck, error } = await supabase
        .from("flashcard_decks")
        .insert({ user_id: userId, title: title.trim(), subject: subject.trim() || null })
        .select("id")
        .single();
      if (error) throw error;

      if (cards.length) {
        const { error: cErr } = await supabase
          .from("flashcards")
          .insert(
            cards.map((c) => ({ user_id: userId, deck_id: deck.id, front: c.front, back: c.back })),
          );
        if (cErr) throw cErr;
      }
      return deck.id as string;
    },
    onSuccess: (id) => {
      toast.success(mode === "import" ? "Deck imported" : "Deck created");
      setTitle("");
      setSubject("");
      setRaw("");
      onCreated(id);
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Couldn't save deck"),
  });

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="font-display">
            {mode === "import" ? "Import Deck" : "Create Deck"}
          </DialogTitle>
          <DialogDescription>
            {mode === "import"
              ? 'Paste cards as "Front | Back" per line, or a JSON array of {front, back}.'
              : "Start an empty deck. Add cards later or generate them with AI."}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <Input placeholder="Deck name" value={title} onChange={(e) => setTitle(e.target.value)} />
          <Input
            placeholder="Subject (optional)"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
          />
          {mode === "import" && (
            <Textarea
              placeholder={
                "Photosynthesis | Converts light to chemical energy\nMitochondria | Powerhouse of the cell"
              }
              value={raw}
              onChange={(e) => setRaw(e.target.value)}
              rows={7}
              className="font-mono text-xs"
            />
          )}
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={() => save.mutate()} disabled={save.isPending}>
            {save.isPending ? "Saving…" : mode === "import" ? "Import" : "Create"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
