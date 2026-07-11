import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { ArrowLeft, Check, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { GRADES, schedule, dueDateFrom, type Grade } from "@/lib/srs";

export const Route = createFileRoute("/_app/flashcards/$deckId")({
  head: () => ({ meta: [{ title: "Review — StudyAI" }] }),
  component: DeckReview,
});

type DueCard = {
  id: string;
  front: string;
  back: string;
  interval: number;
  ease_factor: number;
  repetitions: number;
};

function DeckReview() {
  const { deckId } = Route.useParams();
  const [i, setI] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [reviewed, setReviewed] = useState(0);
  const streakRecorded = useRef(false);

  const today = new Date().toISOString().slice(0, 10);

  // Cards due today, loaded once per session. Reviews mutate the DB but not
  // this list, so the queue stays stable until the deck is reopened.
  const cards = useQuery({
    queryKey: ["due-cards", deckId],
    staleTime: Infinity,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("flashcards")
        .select("id, front, back, interval, ease_factor, repetitions")
        .eq("deck_id", deckId)
        .lte("due_date", today)
        .order("created_at", { ascending: true });
      if (error) throw error;
      return data as DueCard[];
    },
  });

  const deck = useQuery({
    queryKey: ["deck", deckId],
    queryFn: async () => {
      const { data } = await supabase
        .from("flashcard_decks")
        .select("title")
        .eq("id", deckId)
        .maybeSingle();
      return data;
    },
  });

  if (cards.isLoading) return <p className="text-sm text-muted-foreground">Loading…</p>;
  if (cards.isError) {
    return (
      <div className="space-y-6">
        <BackLink />
        <Card className="p-6 text-sm text-destructive">
          Couldn&apos;t load cards: {(cards.error as Error).message}. If this mentions a missing
          column like <code>due_date</code>, the spaced-repetition migration hasn&apos;t been
          applied to the database yet.
        </Card>
      </div>
    );
  }

  const list = cards.data ?? [];
  const title = deck.data?.title ?? "Deck";

  const done = i >= list.length;

  async function rate(grade: Grade) {
    const card = list[i];
    const next = schedule(
      { interval: card.interval, easeFactor: card.ease_factor, repetitions: card.repetitions },
      GRADES[grade],
    );

    await supabase
      .from("flashcards")
      .update({
        interval: next.interval,
        ease_factor: next.easeFactor,
        repetitions: next.repetitions,
        due_date: dueDateFrom(new Date(), next.dueInDays),
        ease: GRADES[grade],
        last_reviewed_at: new Date().toISOString(),
      })
      .eq("id", card.id);

    // Count today's study activity toward the streak, once per session.
    if (!streakRecorded.current) {
      streakRecorded.current = true;
      await supabase.rpc("record_study_activity");
    }

    setReviewed((n) => n + 1);
    setI((n) => n + 1);
    setFlipped(false);
  }

  if (!list.length) {
    return (
      <div className="space-y-6">
        <BackLink />
        <h1 className="font-display text-3xl">{title}</h1>
        <Card className="flex flex-col items-center justify-center p-12 text-center">
          <Check className="h-10 w-10 text-accent" />
          <h3 className="mt-4 font-display text-xl">All caught up</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            No cards are due in this deck right now. Come back later.
          </p>
          <Button asChild className="mt-6">
            <Link to="/flashcards">Back to decks</Link>
          </Button>
        </Card>
      </div>
    );
  }

  if (done) {
    return (
      <div className="space-y-6">
        <BackLink />
        <h1 className="font-display text-3xl">{title}</h1>
        <Card className="flex flex-col items-center justify-center p-12 text-center">
          <Check className="h-10 w-10 text-accent" />
          <h3 className="mt-4 font-display text-xl">Session complete</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            You reviewed {reviewed} {reviewed === 1 ? "card" : "cards"}. Nicely done.
          </p>
          <Button asChild className="mt-6">
            <Link to="/flashcards">Back to decks</Link>
          </Button>
        </Card>
      </div>
    );
  }

  const card = list[i];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <BackLink />
        <div className="text-sm text-muted-foreground">
          {i + 1} / {list.length} due
        </div>
      </div>
      <h1 className="font-display text-3xl">{title}</h1>

      <Card
        onClick={() => setFlipped((f) => !f)}
        className="flex min-h-[280px] cursor-pointer flex-col items-center justify-center p-10 text-center"
      >
        <div className="mb-2 text-xs uppercase tracking-wide text-muted-foreground">
          {flipped ? "Answer" : "Question"}
        </div>
        <div className="font-display text-2xl leading-snug">{flipped ? card.back : card.front}</div>
        <div className="mt-6 text-xs text-muted-foreground">Click card to flip</div>
      </Card>

      {flipped ? (
        <div className="grid grid-cols-4 gap-3">
          <Button variant="outline" onClick={() => rate("again")}>
            Again
          </Button>
          <Button variant="outline" onClick={() => rate("hard")}>
            Hard
          </Button>
          <Button variant="outline" onClick={() => rate("good")}>
            Good
          </Button>
          <Button onClick={() => rate("easy")}>Easy</Button>
        </div>
      ) : (
        <Button className="w-full" variant="secondary" onClick={() => setFlipped(true)}>
          <RotateCcw className="mr-2 h-4 w-4" /> Show answer
        </Button>
      )}
    </div>
  );
}

function BackLink() {
  return (
    <Link
      to="/flashcards"
      className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
    >
      <ArrowLeft className="h-3.5 w-3.5" /> All decks
    </Link>
  );
}
