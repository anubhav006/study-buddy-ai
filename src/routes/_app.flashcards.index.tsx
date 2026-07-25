import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { BarChart3, Layers, PanelLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { supabase } from "@/integrations/supabase/client";
import { DeckSidebar } from "@/components/flashcards/deck-sidebar";
import { FlashcardPlayer } from "@/components/flashcards/flashcard-player";
import { StudyStats } from "@/components/flashcards/study-stats";
import { FlashcardsEmptyState } from "@/components/flashcards/empty-state";
import type { SessionSummary } from "@/components/flashcards/use-review-session";

type FlashcardsSearch = { deck?: string; new?: boolean };

export const Route = createFileRoute("/_app/flashcards/")({
  head: () => ({ meta: [{ title: "Flashcards — DocTutor" }] }),
  validateSearch: (search: Record<string, unknown>): FlashcardsSearch => ({
    deck: typeof search.deck === "string" ? search.deck : undefined,
    new: search.new === true || search.new === "true" ? true : undefined,
  }),
  component: FlashcardsWorkspace,
});

function FlashcardsWorkspace() {
  const { deck, new: openNew } = Route.useSearch();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [session, setSession] = useState<SessionSummary | null>(null);
  const [deckSheet, setDeckSheet] = useState(false);
  // Deep link from the top-nav "+ Create → Create Flashcards".
  const [createSignal, setCreateSignal] = useState(0);

  useEffect(() => {
    if (openNew) {
      setCreateSignal((n) => n + 1);
      navigate({ to: "/flashcards", search: deck ? { deck } : {}, replace: true });
    }
  }, [openNew, deck, navigate]);

  const onSession = useCallback((s: SessionSummary | null) => setSession(s), []);

  const selectDeck = useCallback(
    (id: string) => {
      setDeckSheet(false);
      navigate({ to: "/flashcards", search: { deck: id } });
    },
    [navigate],
  );

  // Do any decks exist? Drives the full-page empty state.
  const hasDecks = useQuery({
    queryKey: ["has-decks"],
    queryFn: async () => {
      const { count } = await supabase
        .from("flashcard_decks")
        .select("id", { count: "exact", head: true });
      return (count ?? 0) > 0;
    },
  });

  if (hasDecks.isSuccess && !hasDecks.data) {
    return (
      <FlashcardsEmptyState
        onCreated={(id) => {
          qc.invalidateQueries({ queryKey: ["has-decks"] });
          selectDeck(id);
        }}
      />
    );
  }

  const sidebar = (
    <DeckSidebar selectedDeckId={deck ?? null} onSelect={selectDeck} createSignal={createSignal} />
  );

  return (
    <div className="-mt-2">
      {/* Mobile / tablet controls */}
      <div className="mb-4 flex items-center justify-between gap-2 2xl:hidden">
        <Sheet open={deckSheet} onOpenChange={setDeckSheet}>
          <SheetTrigger asChild>
            <Button variant="outline" size="sm">
              <PanelLeft className="mr-2 h-4 w-4" /> Decks
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="w-[min(92vw,360px)] max-w-none p-4">
            <SheetTitle className="mb-3 font-display text-lg">Decks</SheetTitle>
            {sidebar}
          </SheetContent>
        </Sheet>

        <Sheet>
          <SheetTrigger asChild>
            <Button variant="outline" size="sm">
              <BarChart3 className="mr-2 h-4 w-4" /> Stats
            </Button>
          </SheetTrigger>
          <SheetContent
            side="right"
            className="w-full max-w-none p-4 sm:w-[min(92vw,420px)] sm:max-w-none"
          >
            <SheetTitle className="mb-3 font-display text-lg">Study Statistics</SheetTitle>
            <StudyStats session={session} />
          </SheetContent>
        </Sheet>
      </div>

      {/* Workspace grid */}
      <div className="grid min-w-0 gap-6 2xl:grid-cols-[minmax(240px,260px)_minmax(0,1fr)_minmax(280px,300px)]">
        <aside className="hidden 2xl:block">
          <div className="sticky top-6 h-[calc(100dvh-8rem)]">{sidebar}</div>
        </aside>

        <section className="min-w-0">
          {deck ? (
            <FlashcardPlayer key={deck} deckId={deck} onSession={onSession} />
          ) : (
            <SelectDeckPrompt onOpenDecks={() => setDeckSheet(true)} />
          )}
        </section>

        <aside className="hidden 2xl:block">
          <div className="sticky top-6 h-[calc(100dvh-8rem)]">
            <StudyStats session={session} />
          </div>
        </aside>
      </div>
    </div>
  );
}

function SelectDeckPrompt({ onOpenDecks }: { onOpenDecks: () => void }) {
  return (
    <div className="flex min-h-[360px] flex-col items-center justify-center rounded-[20px] border border-dashed border-border p-6 text-center sm:p-10">
      <span className="grid h-16 w-16 place-items-center rounded-2xl bg-accent/10">
        <Layers className="h-8 w-8 text-accent" />
      </span>
      <h2 className="mt-4 font-display text-xl">Pick a deck to start studying</h2>
      <p className="mt-1 max-w-xs text-sm text-muted-foreground">
        Choose a deck from the list to begin a spaced-repetition session.
      </p>
      <Button variant="outline" className="mt-5 2xl:hidden" onClick={onOpenDecks}>
        Browse decks
      </Button>
    </div>
  );
}
