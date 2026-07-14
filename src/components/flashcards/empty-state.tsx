"use client";

import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Layers, Loader2, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { generateFlashcards } from "@/lib/ai.functions";

// Shown when the user has no decks at all. Offers a one-click AI generation
// from their most recent document, mirroring the dashboard's quick action.
export function FlashcardsEmptyState({ onCreated }: { onCreated?: (deckId: string) => void }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const fcFn = useServerFn(generateFlashcards);
  const [busy, setBusy] = useState(false);

  const latest = useQuery({
    queryKey: ["latest-doc", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data } = await supabase
        .from("documents")
        .select("id")
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      return data?.id ?? null;
    },
  });

  async function generate() {
    if (!latest.data) {
      toast.info("Upload a document first, then generate flashcards from it.");
      navigate({ to: "/documents" });
      return;
    }
    setBusy(true);
    try {
      const res = await fcFn({ data: { documentId: latest.data, count: 12 } });
      toast.success(`Created ${res.count} flashcards`);
      qc.invalidateQueries({ queryKey: ["decks"] });
      onCreated?.(res.deckId);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't generate flashcards");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto flex max-w-md flex-col items-center justify-center py-20 text-center">
      <div className="relative">
        <span className="grid h-24 w-24 place-items-center rounded-3xl bg-accent/10">
          <Layers className="h-12 w-12 text-accent" />
        </span>
        <span className="absolute -right-2 -top-2 grid h-9 w-9 place-items-center rounded-full bg-card shadow-md">
          <Sparkles className="h-5 w-5 text-accent" />
        </span>
      </div>

      <h2 className="mt-6 font-display text-2xl">No Flashcards Yet</h2>
      <p className="mt-2 text-sm text-muted-foreground">
        Generate AI flashcards from your uploaded documents in one click.
      </p>

      <Button size="lg" className="mt-6 rounded-xl" onClick={generate} disabled={busy}>
        {busy ? (
          <>
            <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Generating…
          </>
        ) : (
          <>
            <Sparkles className="mr-2 h-4 w-4" /> Generate Flashcards
          </>
        )}
      </Button>
    </div>
  );
}
