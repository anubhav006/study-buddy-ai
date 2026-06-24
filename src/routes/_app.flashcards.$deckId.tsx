import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ArrowLeft, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_app/flashcards/$deckId")({
  head: () => ({ meta: [{ title: "Review — StudyAI" }] }),
  component: DeckReview,
});

function DeckReview() {
  const { deckId } = Route.useParams();
  const [i, setI] = useState(0);
  const [flipped, setFlipped] = useState(false);

  const cards = useQuery({
    queryKey: ["cards", deckId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("flashcards")
        .select("id, front, back")
        .eq("deck_id", deckId)
        .order("created_at", { ascending: true });
      if (error) throw error;
      return data;
    },
  });

  const deck = useQuery({
    queryKey: ["deck", deckId],
    queryFn: async () => {
      const { data } = await supabase.from("flashcard_decks").select("title").eq("id", deckId).maybeSingle();
      return data;
    },
  });

  if (cards.isLoading) return <p className="text-sm text-muted-foreground">Loading…</p>;
  const list = cards.data ?? [];
  if (!list.length) return <p className="text-sm text-muted-foreground">No cards in this deck.</p>;

  const card = list[Math.min(i, list.length - 1)];

  async function rate(quality: number) {
    await supabase.from("flashcards").update({ ease: quality, last_reviewed_at: new Date().toISOString() }).eq("id", card.id);
    if (i + 1 < list.length) {
      setI(i + 1);
      setFlipped(false);
    } else {
      setI(0);
      setFlipped(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <Link to="/flashcards" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-3.5 w-3.5" /> All decks
        </Link>
        <div className="text-sm text-muted-foreground">{i + 1} / {list.length}</div>
      </div>
      <h1 className="font-display text-3xl">{deck.data?.title ?? "Deck"}</h1>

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

      <div className="grid grid-cols-3 gap-3">
        <Button variant="outline" onClick={() => rate(1)}>Hard</Button>
        <Button variant="outline" onClick={() => rate(3)}>Good</Button>
        <Button onClick={() => rate(5)}>Easy</Button>
      </div>

      <div className="flex justify-center">
        <Button variant="ghost" size="sm" onClick={() => { setI(0); setFlipped(false); }}>
          <RotateCcw className="mr-2 h-4 w-4" /> Restart
        </Button>
      </div>
    </div>
  );
}
