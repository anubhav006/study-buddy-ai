"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ChevronLeft,
  ChevronRight,
  Flag,
  Maximize,
  Minimize,
  RotateCcw,
  Shuffle,
  Star,
  Volume2,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { cn } from "@/lib/utils";
import { GRADES, schedule, dueDateFrom, type Grade } from "@/lib/srs";
import { XP_BY_GRADE, COINS_BY_GRADE } from "./gamification";
import {
  buildQueue,
  modeUpdatesSchedule,
  STUDY_MODES,
  useReviewSession,
  type SessionCard,
  type SessionSummary,
  type StudyMode,
} from "./use-review-session";
import { FlashcardCard } from "./flashcard-card";
import { AiActions } from "./ai-actions";
import { Confetti } from "./confetti";

const RATINGS: { grade: Grade; label: string; dot: string; key: string }[] = [
  { grade: "again", label: "Again", dot: "🔴", key: "1" },
  { grade: "hard", label: "Hard", dot: "🟠", key: "2" },
  { grade: "good", label: "Good", dot: "🟢", key: "3" },
  { grade: "easy", label: "Easy", dot: "🔵", key: "4" },
];

function plainText(md: string) {
  return md
    .replace(/[#*_`>~$]/g, "")
    .replace(/\[(.*?)\]\(.*?\)/g, "$1")
    .trim();
}

export function FlashcardPlayer({
  deckId,
  onSession,
}: {
  deckId: string;
  onSession?: (s: SessionSummary | null) => void;
}) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const today = new Date().toISOString().slice(0, 10);
  const rootRef = useRef<HTMLDivElement>(null);
  const streakRecorded = useRef(false);

  const [mode, setMode] = useState<StudyMode>("spaced");
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [bookmarks, setBookmarks] = useState<Record<string, boolean>>({});

  const deck = useQuery({
    queryKey: ["deck-meta", deckId],
    queryFn: async () => {
      const { data } = await supabase
        .from("flashcard_decks")
        .select("title, document_id")
        .eq("id", deckId)
        .maybeSingle();
      return data;
    },
  });

  // All cards for the deck, loaded once per deck; the active queue is derived
  // client-side so switching study modes never needs a refetch.
  const cards = useQuery({
    queryKey: ["deck-cards", deckId],
    staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("flashcards")
        .select(
          "id, front, back, interval, ease_factor, repetitions, due_date, is_bookmarked, created_at",
        )
        .eq("deck_id", deckId)
        .order("created_at", { ascending: true });
      if (error) throw error;
      return (data ?? []) as SessionCard[];
    },
  });

  const baseQueue = useMemo(
    () => buildQueue(cards.data ?? [], mode, today),
    [cards.data, mode, today],
  );
  const [queue, setQueue] = useState<SessionCard[]>([]);
  const session = useReviewSession(queue);
  const { reset } = session;

  // Rebuild + restart whenever the mode or the underlying cards change.
  useEffect(() => {
    setQueue(baseQueue);
    reset();
  }, [baseQueue, reset]);

  // Publish a live session snapshot to the stats panel.
  const remaining = Math.max(0, queue.length - session.index);
  useEffect(() => {
    onSession?.({
      mode,
      total: queue.length,
      reviewed: session.stats.reviewed,
      remaining,
      accuracy: session.stats.accuracy,
      avgMs: session.stats.avgMs,
      studyMs: session.stats.totalMs,
    });
  }, [mode, queue.length, remaining, session.stats, onSession]);
  useEffect(() => () => onSession?.(null), [onSession]);

  useEffect(() => {
    function onFsChange() {
      setIsFullscreen(!!document.fullscreenElement);
    }
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  const current = session.current;
  const bookmarked = current ? (bookmarks[current.id] ?? current.is_bookmarked) : false;

  const rate = useCallback(
    async (grade: Grade) => {
      if (!current || !session.flipped || !user) return;
      const quality = GRADES[grade];
      const ms = session.rate(grade);

      try {
        if (modeUpdatesSchedule(mode)) {
          const next = schedule(
            {
              interval: current.interval,
              easeFactor: current.ease_factor,
              repetitions: current.repetitions,
            },
            quality,
          );
          await supabase
            .from("flashcards")
            .update({
              interval: next.interval,
              ease_factor: next.easeFactor,
              repetitions: next.repetitions,
              due_date: dueDateFrom(new Date(), next.dueInDays),
              ease: quality,
              last_reviewed_at: new Date().toISOString(),
            })
            .eq("id", current.id);
        } else {
          await supabase
            .from("flashcards")
            .update({ ease: quality, last_reviewed_at: new Date().toISOString() })
            .eq("id", current.id);
        }

        await supabase.from("card_reviews").insert({
          user_id: user.id,
          card_id: current.id,
          deck_id: deckId,
          grade: quality,
          response_ms: ms,
          mode,
        });

        await supabase.rpc("add_study_rewards", {
          p_xp: XP_BY_GRADE[grade],
          p_coins: COINS_BY_GRADE[grade],
        });

        if (!streakRecorded.current) {
          streakRecorded.current = true;
          await supabase.rpc("record_study_activity");
          await supabase
            .from("flashcard_decks")
            .update({ last_studied_at: new Date().toISOString() })
            .eq("id", deckId);
        }

        qc.invalidateQueries({ queryKey: ["study-stats"] });
        qc.invalidateQueries({ queryKey: ["gamification"] });
        qc.invalidateQueries({ queryKey: ["decks"] });
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "Couldn't save your review");
      }
    },
    [current, session, user, mode, deckId, qc],
  );

  const toggleBookmark = useCallback(async () => {
    if (!current) return;
    const next = !bookmarked;
    setBookmarks((b) => ({ ...b, [current.id]: next }));
    const { error } = await supabase
      .from("flashcards")
      .update({ is_bookmarked: next })
      .eq("id", current.id);
    if (error) {
      setBookmarks((b) => ({ ...b, [current.id]: !next }));
      toast.error("Couldn't update bookmark");
    }
  }, [current, bookmarked]);

  const toggleFullscreen = useCallback(() => {
    if (document.fullscreenElement) document.exitFullscreen();
    else rootRef.current?.requestFullscreen?.();
  }, []);

  const readAloud = useCallback(() => {
    if (!current || typeof window === "undefined" || !window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    const text = plainText(session.flipped ? current.back : current.front);
    window.speechSynthesis.speak(new SpeechSynthesisUtterance(text));
  }, [current, session.flipped]);

  const shuffleQueue = useCallback(() => {
    setQueue((q) => {
      const a = [...q];
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
      }
      return a;
    });
    reset();
  }, [reset]);

  // Keyboard shortcuts, ignored while typing in a field.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const el = e.target as HTMLElement | null;
      if (el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))) return;
      if (session.done || !current) {
        if (e.key.toLowerCase() === "f") toggleFullscreen();
        return;
      }
      switch (e.key) {
        case " ":
          e.preventDefault();
          session.flip();
          break;
        case "ArrowRight":
          session.next();
          break;
        case "ArrowLeft":
          session.prev();
          break;
        case "1":
        case "2":
        case "3":
        case "4": {
          const r = RATINGS.find((x) => x.key === e.key);
          if (r && session.flipped) rate(r.grade);
          break;
        }
        case "s":
        case "S":
          shuffleQueue();
          break;
        case "b":
        case "B":
          toggleBookmark();
          break;
        case "f":
        case "F":
          toggleFullscreen();
          break;
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [session, current, rate, shuffleQueue, toggleBookmark, toggleFullscreen]);

  const activeMode = STUDY_MODES.find((m) => m.value === mode);

  if (cards.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-9 w-56" />
        <Skeleton className="h-[360px] w-full rounded-[20px]" />
        <Skeleton className="h-10 w-full" />
      </div>
    );
  }

  return (
    <div ref={rootRef} className="flex min-h-[480px] min-w-0 flex-col bg-background sm:min-h-[520px]">
      {/* Header: title + mode selector */}
      <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="truncate font-display text-2xl sm:text-3xl">
            {deck.data?.title ?? "Deck"}
          </h1>
          <p className="text-xs text-muted-foreground">{activeMode?.hint}</p>
        </div>
        <Select value={mode} onValueChange={(v) => setMode(v as StudyMode)}>
          <SelectTrigger className="w-full sm:w-[190px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {STUDY_MODES.map((m) => (
              <SelectItem key={m.value} value={m.value}>
                {m.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Progress bar */}
      <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-muted">
        <div
          className="h-full rounded-full bg-accent transition-[width] duration-500 ease-out"
          style={{ width: `${queue.length ? (session.index / queue.length) * 100 : 0}%` }}
        />
      </div>
      <div className="mt-1 flex justify-between text-xs text-muted-foreground">
        <span>
          {Math.min(session.index + (session.done ? 0 : 1), queue.length)} / {queue.length}
        </span>
        <span>{remaining} remaining</span>
      </div>

      {queue.length === 0 ? (
        <EmptyQueue mode={mode} />
      ) : session.done ? (
        <SessionComplete
          reviewed={session.stats.reviewed}
          accuracy={session.stats.accuracy}
          onAgain={() => {
            setQueue(baseQueue);
            reset();
          }}
        />
      ) : current ? (
        <div className="mt-6 flex flex-1 flex-col">
          <FlashcardCard
            front={current.front}
            back={current.back}
            flipped={session.flipped}
            onFlip={session.flip}
            onSwipe={(d) => (d === "left" ? session.next() : session.prev())}
          />

          {/* Control strip */}
          <div className="touch-scroll -mx-3 mt-4 flex items-center justify-start gap-1.5 overflow-x-auto px-3 pb-1 sm:mx-0 sm:flex-wrap sm:justify-center sm:px-0">
            <ControlButton label="Previous" onClick={session.prev} disabled={session.index === 0}>
              <ChevronLeft className="h-4 w-4" />
            </ControlButton>
            <Button variant="secondary" className="rounded-full px-5" onClick={session.flip}>
              <RotateCcw className="mr-2 h-4 w-4" /> Flip
            </Button>
            <ControlButton label="Next" onClick={session.next}>
              <ChevronRight className="h-4 w-4" />
            </ControlButton>
            <ControlButton label="Shuffle" onClick={shuffleQueue}>
              <Shuffle className="h-4 w-4" />
            </ControlButton>
            <ControlButton
              label="Bookmark"
              onClick={toggleBookmark}
              className={cn(bookmarked && "text-accent")}
            >
              <Star className={cn("h-4 w-4", bookmarked && "fill-accent")} />
            </ControlButton>
            <ControlButton label="Read aloud" onClick={readAloud}>
              <Volume2 className="h-4 w-4" />
            </ControlButton>
            <ControlButton
              label="Report issue"
              onClick={() => toast.success("Thanks — we'll take a look at this card.")}
            >
              <Flag className="h-4 w-4" />
            </ControlButton>
            <ControlButton label="Fullscreen" onClick={toggleFullscreen}>
              {isFullscreen ? <Minimize className="h-4 w-4" /> : <Maximize className="h-4 w-4" />}
            </ControlButton>
          </div>

          {/* Reveal / rating */}
          <div className="mt-5">
            {session.flipped ? (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {RATINGS.map((r) => (
                  <Button
                    key={r.grade}
                    variant={r.grade === "easy" ? "default" : "outline"}
                    className="h-12 flex-col gap-0.5 rounded-xl"
                    onClick={() => rate(r.grade)}
                  >
                    <span className="text-sm font-semibold">
                      {r.dot} {r.label}
                    </span>
                    <span className="text-[10px] font-normal text-muted-foreground">
                      press {r.key}
                    </span>
                  </Button>
                ))}
              </div>
            ) : (
              <Button
                className="h-12 w-full rounded-xl"
                variant="secondary"
                onClick={session.reveal}
              >
                Show Answer <span className="ml-2 text-xs text-muted-foreground">(Space)</span>
              </Button>
            )}
          </div>

          {/* AI quick actions */}
          <div className="mt-6 border-t border-border pt-5">
            <div className="mb-2 text-center text-[11px] font-medium uppercase tracking-widest text-muted-foreground">
              AI Study Tools
            </div>
            <AiActions
              card={{ id: current.id, front: current.front, back: current.back }}
              deckId={deckId}
              documentId={deck.data?.document_id ?? null}
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}

function ControlButton({
  children,
  label,
  onClick,
  disabled,
  className,
}: {
  children: React.ReactNode;
  label: string;
  onClick: () => void;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      className={cn("rounded-full", className)}
    >
      {children}
    </Button>
  );
}

function EmptyQueue({ mode }: { mode: StudyMode }) {
  const msg =
    mode === "spaced"
      ? "No cards are due right now. Switch to Classic Review to study ahead."
      : mode === "favorites"
        ? "No bookmarked cards yet. Tap the star on a card to add one."
        : mode === "weak"
          ? "No weak cards yet — review a few times and the tricky ones will show up here."
          : "This deck has no cards yet.";
  return (
    <div className="mt-10 flex flex-1 flex-col items-center justify-center rounded-[20px] border border-dashed border-border p-12 text-center">
      <p className="max-w-xs text-sm text-muted-foreground">{msg}</p>
    </div>
  );
}

function SessionComplete({
  reviewed,
  accuracy,
  onAgain,
}: {
  reviewed: number;
  accuracy: number;
  onAgain: () => void;
}) {
  return (
    <div className="relative mt-8 flex flex-1 flex-col items-center justify-center rounded-[20px] border border-border bg-card p-12 text-center shadow-lg">
      <Confetti />
      <div className="text-5xl">🎉</div>
      <h3 className="mt-4 font-display text-2xl">Session complete!</h3>
      <p className="mt-1 text-sm text-muted-foreground">
        You reviewed {reviewed} {reviewed === 1 ? "card" : "cards"}
        {reviewed > 0 && <> · {accuracy}% rated Good or Easy</>}.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        <Button variant="outline" onClick={onAgain}>
          <RotateCcw className="mr-2 h-4 w-4" /> Study again
        </Button>
        <Button asChild>
          <Link to="/flashcards">Back to decks</Link>
        </Button>
      </div>
    </div>
  );
}
