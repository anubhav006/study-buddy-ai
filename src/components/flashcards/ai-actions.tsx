"use client";

import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  BookMarked,
  GraduationCap,
  Languages,
  Lightbulb,
  MessageCircleQuestion,
  Sparkles,
  Wand2,
  Baby,
  Layers,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { MessageResponse } from "@/components/ai-elements/message";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { generateQuiz } from "@/lib/ai.functions";
import {
  explainCard,
  generateMnemonic,
  translateCard,
  generateRelatedCards,
} from "@/lib/flashcard-ai.functions";

type Card = { id: string; front: string; back: string };

const LANGUAGES = [
  "Spanish",
  "French",
  "German",
  "Hindi",
  "Japanese",
  "Mandarin Chinese",
  "Arabic",
];

const QUICK: { key: string; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { key: "explain", label: "Explain", icon: Lightbulb },
  { key: "simplify", label: "Simplify", icon: Baby },
  { key: "example", label: "Example", icon: Sparkles },
  { key: "mnemonic", label: "Mnemonic", icon: Wand2 },
  { key: "translate", label: "Translate", icon: Languages },
  { key: "related", label: "Related Cards", icon: Layers },
  { key: "quiz", label: "Quiz from Card", icon: GraduationCap },
  { key: "notes", label: "Save to Notes", icon: BookMarked },
  { key: "ask", label: "Ask AI", icon: MessageCircleQuestion },
];

export function AiActions({
  card,
  deckId,
  documentId,
}: {
  card: Card;
  deckId: string;
  documentId: string | null;
}) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();

  const explainFn = useServerFn(explainCard);
  const mnemonicFn = useServerFn(generateMnemonic);
  const translateFn = useServerFn(translateCard);
  const relatedFn = useServerFn(generateRelatedCards);
  const quizFn = useServerFn(generateQuiz);

  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [language, setLanguage] = useState(LANGUAGES[0]);

  async function showText(label: string, run: () => Promise<string>) {
    setTitle(label);
    setContent(null);
    setLoading(true);
    setOpen(true);
    try {
      setContent(await run());
    } catch (e) {
      setContent(`> ${e instanceof Error ? e.message : "Something went wrong."}`);
    } finally {
      setLoading(false);
    }
  }

  async function runTranslate(lang: string) {
    setLanguage(lang);
    await showText(`Translation — ${lang}`, async () => {
      const t = await translateFn({ data: { cardId: card.id, language: lang } });
      return `**Front**\n\n${t.front}\n\n---\n\n**Back**\n\n${t.back}`;
    });
  }

  async function onAction(key: string) {
    if (busyKey) return;
    switch (key) {
      case "explain":
      case "simplify":
      case "example":
        return showText(
          key === "simplify" ? "Simplified" : key === "example" ? "Examples" : "Explanation",
          async () => (await explainFn({ data: { cardId: card.id, mode: key } })).text,
        );
      case "mnemonic":
        return showText(
          "Mnemonic",
          async () => (await mnemonicFn({ data: { cardId: card.id } })).text,
        );
      case "translate":
        return runTranslate(language);
      case "related":
        setBusyKey(key);
        try {
          const res = await relatedFn({ data: { cardId: card.id, count: 4 } });
          toast.success(`Added ${res.added} related cards to this deck`);
          qc.invalidateQueries({ queryKey: ["deck-cards", deckId] });
          qc.invalidateQueries({ queryKey: ["decks"] });
        } catch (e) {
          toast.error(e instanceof Error ? e.message : "Couldn't generate cards");
        } finally {
          setBusyKey(null);
        }
        return;
      case "notes":
        setBusyKey(key);
        try {
          if (!user) throw new Error("Not signed in");
          const { error } = await supabase.from("card_notes").insert({
            user_id: user.id,
            card_id: card.id,
            deck_id: deckId,
            content: `**Q:** ${card.front}\n\n**A:** ${card.back}`,
          });
          if (error) throw error;
          toast.success("Saved to notes");
        } catch (e) {
          toast.error(e instanceof Error ? e.message : "Couldn't save note");
        } finally {
          setBusyKey(null);
        }
        return;
      case "quiz":
        if (!documentId) {
          toast.info("This deck isn't linked to a document, so a quiz can't be generated from it.");
          return;
        }
        setBusyKey(key);
        try {
          const res = await quizFn({ data: { documentId, count: 5 } });
          toast.success("Quiz ready");
          navigate({ to: "/quizzes/$quizId", params: { quizId: res.quizId } });
        } catch (e) {
          toast.error(e instanceof Error ? e.message : "Couldn't create quiz");
        } finally {
          setBusyKey(null);
        }
        return;
      case "ask":
        if (!documentId) {
          toast.info("This deck isn't linked to a document to chat about.");
          return;
        }
        navigate({ to: "/chat/$docId", params: { docId: documentId } });
        return;
    }
  }

  return (
    <>
      <div className="flex flex-wrap items-center justify-center gap-2">
        {QUICK.map((a) => {
          const Icon = a.icon;
          return (
            <Button
              key={a.key}
              variant="outline"
              size="sm"
              className="rounded-full"
              disabled={busyKey === a.key}
              onClick={() => onAction(a.key)}
            >
              <Icon className="mr-1.5 h-3.5 w-3.5 text-accent" />
              {a.label}
            </Button>
          );
        })}
      </div>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent className="flex w-full flex-col gap-4 sm:max-w-md">
          <SheetHeader className="p-0">
            <SheetTitle className="font-display text-xl">{title}</SheetTitle>
          </SheetHeader>

          {title.startsWith("Translation") && (
            <Select value={language} onValueChange={runTranslate}>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {LANGUAGES.map((l) => (
                  <SelectItem key={l} value={l}>
                    {l}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}

          <div className="min-h-0 flex-1 overflow-y-auto text-sm leading-relaxed">
            {loading || content === null ? (
              <div className="space-y-3">
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-5/6" />
                <Skeleton className="h-4 w-2/3" />
              </div>
            ) : (
              <MessageResponse>{content}</MessageResponse>
            )}
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
