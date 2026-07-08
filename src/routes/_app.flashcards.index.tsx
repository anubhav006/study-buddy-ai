import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { BookOpen } from "lucide-react";
import { Card } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_app/flashcards/")({
  head: () => ({ meta: [{ title: "Flashcards — StudyAI" }] }),
  component: FlashcardsIndex,
});

function FlashcardsIndex() {
  const decks = useQuery({
    queryKey: ["decks"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("flashcard_decks")
        .select("id, title, created_at, flashcards(count)")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-4xl">Flashcards</h1>
        <p className="mt-2 text-muted-foreground">Decks generated from your documents.</p>
      </div>

      {decks.isLoading ? (
        <Card className="p-8 text-center text-sm text-muted-foreground">Loading…</Card>
      ) : !decks.data?.length ? (
        <Card className="p-10 text-center">
          <BookOpen className="mx-auto h-10 w-10 text-muted-foreground" />
          <h3 className="mt-4 font-display text-xl">No decks yet</h3>
          <p className="mt-1 text-sm text-muted-foreground">Open a document and tap Flashcards to generate one.</p>
        </Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {decks.data.map((d) => {
            const count = Array.isArray(d.flashcards) && d.flashcards[0]?.count ? d.flashcards[0].count : 0;
            return (
              <Link key={d.id} to="/flashcards/$deckId" params={{ deckId: d.id }} className="group">
                <Card className="p-5 transition-colors group-hover:border-accent">
                  <div className="flex items-start gap-3">
                    <BookOpen className="mt-0.5 h-5 w-5 text-accent" />
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-medium">{d.title}</div>
                      <div className="mt-1 text-xs text-muted-foreground">{count} cards</div>
                    </div>
                  </div>
                </Card>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
