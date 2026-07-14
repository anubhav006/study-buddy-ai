"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { BookOpen, FileText, Layers, Loader2, Sparkles, StickyNote, Wand2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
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
import { generateQuizAdvanced } from "@/lib/quiz-ai.functions";
import { DIFFICULTIES, QUESTION_TYPES, type Difficulty, type QuestionType } from "@/lib/quiz-types";

type SourceKind = "document" | "documents" | "flashcards" | "notes";

const SOURCES: { kind: SourceKind; label: string; hint: string; icon: typeof FileText }[] = [
  { kind: "document", label: "PDF / Document", hint: "From a single document", icon: FileText },
  { kind: "documents", label: "Multiple Documents", hint: "Combine several sources", icon: Layers },
  { kind: "notes", label: "AI Notes", hint: "From a saved summary", icon: StickyNote },
  { kind: "flashcards", label: "Flashcards", hint: "From a deck you made", icon: BookOpen },
];

type Options = {
  examMode: boolean;
  practiceMode: boolean;
  adaptiveAI: boolean;
  shuffleQuestions: boolean;
  shuffleOptions: boolean;
  explanations: boolean;
  negativeMarking: boolean;
};

const OPTION_ROWS: { key: keyof Options; label: string; hint: string }[] = [
  { key: "examMode", label: "Exam Mode", hint: "Timed, no answers until the end" },
  { key: "practiceMode", label: "Practice Mode", hint: "Instant feedback per question" },
  { key: "adaptiveAI", label: "Adaptive AI", hint: "Reorder by your performance" },
  { key: "shuffleQuestions", label: "Shuffle Questions", hint: "Randomise order" },
  { key: "shuffleOptions", label: "Shuffle Options", hint: "Randomise choices" },
  { key: "explanations", label: "Explanations", hint: "Include AI rationale" },
  { key: "negativeMarking", label: "Negative Marking", hint: "Penalise wrong answers" },
];

export function QuizGenerator({
  open,
  onOpenChange,
  onGenerated,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onGenerated: (quizId: string) => void;
}) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const genFn = useServerFn(generateQuizAdvanced);

  const [source, setSource] = useState<SourceKind>("document");
  const [docIds, setDocIds] = useState<string[]>([]);
  const [deckId, setDeckId] = useState<string>("");
  const [summaryId, setSummaryId] = useState<string>("");
  const [types, setTypes] = useState<QuestionType[]>(["mcq", "true_false"]);
  const [difficulty, setDifficulty] = useState<Difficulty | "mixed">("mixed");
  const [count, setCount] = useState(10);
  const [minutes, setMinutes] = useState(10);
  const [busy, setBusy] = useState(false);
  const [opts, setOpts] = useState<Options>({
    examMode: false,
    practiceMode: true,
    adaptiveAI: false,
    shuffleQuestions: true,
    shuffleOptions: true,
    explanations: true,
    negativeMarking: false,
  });

  const docs = useQuery({
    queryKey: ["gen-docs", user?.id],
    enabled: !!user && open,
    queryFn: async () => {
      const { data } = await supabase
        .from("documents")
        .select("id, title")
        .order("created_at", { ascending: false });
      return (data ?? []) as { id: string; title: string }[];
    },
  });

  const decks = useQuery({
    queryKey: ["gen-decks", user?.id],
    enabled: !!user && open && source === "flashcards",
    queryFn: async () => {
      const { data } = await supabase
        .from("flashcard_decks")
        .select("id, title")
        .order("created_at", { ascending: false });
      return (data ?? []) as { id: string; title: string }[];
    },
  });

  const summaries = useQuery({
    queryKey: ["gen-summaries", user?.id],
    enabled: !!user && open && source === "notes",
    queryFn: async () => {
      const { data } = await supabase
        .from("summaries")
        .select("id, content, documents(title)")
        .order("created_at", { ascending: false });
      return (data ?? []) as {
        id: string;
        content: string;
        documents?: { title?: string } | null;
      }[];
    },
  });

  function toggleType(t: QuestionType) {
    setTypes((prev) => (prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t]));
  }

  function toggleDoc(id: string) {
    setDocIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  const sourceReady =
    (source === "document" && docIds.length === 1) ||
    (source === "documents" && docIds.length >= 1) ||
    (source === "flashcards" && !!deckId) ||
    (source === "notes" && !!summaryId);

  async function generate() {
    if (!sourceReady) {
      toast.info("Pick a source to generate from.");
      return;
    }
    if (!types.length) {
      toast.info("Choose at least one question type.");
      return;
    }
    setBusy(true);
    try {
      const res = await genFn({
        data: {
          documentIds: source === "flashcards" || source === "notes" ? undefined : docIds,
          deckId: source === "flashcards" ? deckId : undefined,
          summaryId: source === "notes" ? summaryId : undefined,
          questionTypes: types,
          difficulty,
          count,
          timeLimitSeconds: opts.examMode ? minutes * 60 : minutes * 60,
          options: opts,
        },
      });
      toast.success(`Generated ${res.count} questions`);
      qc.invalidateQueries({ queryKey: ["quizzes"] });
      qc.invalidateQueries({ queryKey: ["quiz-dashboard"] });
      onGenerated(res.quizId);
      onOpenChange(false);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't generate the quiz");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-display text-2xl">
            <Wand2 className="h-5 w-5 text-accent" /> Generate Quiz
          </DialogTitle>
          <DialogDescription>
            AI-crafted questions from your study material — tuned exactly how you like.
          </DialogDescription>
        </DialogHeader>

        {busy ? (
          <GeneratingState count={count} />
        ) : (
          <div className="space-y-6 pt-2">
            {/* Source */}
            <Section title="Source">
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {SOURCES.map((s) => {
                  const Icon = s.icon;
                  const active = source === s.kind;
                  return (
                    <button
                      key={s.kind}
                      onClick={() => {
                        setSource(s.kind);
                        setDocIds([]);
                      }}
                      className={cn(
                        "flex flex-col items-start gap-1 rounded-xl border p-3 text-left transition-all hover:-translate-y-0.5",
                        active ? "border-accent bg-accent/5 shadow-sm" : "border-border bg-card",
                      )}
                    >
                      <Icon
                        className={cn("h-4 w-4", active ? "text-accent" : "text-muted-foreground")}
                      />
                      <span className="text-xs font-medium">{s.label}</span>
                      <span className="text-[10px] text-muted-foreground">{s.hint}</span>
                    </button>
                  );
                })}
              </div>

              {/* Source picker */}
              <div className="mt-3">
                {(source === "document" || source === "documents") && (
                  <div className="max-h-40 space-y-1 overflow-y-auto rounded-xl border border-border p-2">
                    {docs.isLoading ? (
                      <p className="p-2 text-xs text-muted-foreground">Loading documents…</p>
                    ) : !docs.data?.length ? (
                      <p className="p-2 text-xs text-muted-foreground">
                        No documents yet — upload one first.
                      </p>
                    ) : (
                      docs.data.map((d) => {
                        const picked = docIds.includes(d.id);
                        return (
                          <button
                            key={d.id}
                            onClick={() =>
                              source === "document" ? setDocIds([d.id]) : toggleDoc(d.id)
                            }
                            className={cn(
                              "flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm transition-colors",
                              picked ? "bg-accent/10 text-foreground" : "hover:bg-muted/60",
                            )}
                          >
                            <span
                              className={cn(
                                "grid h-4 w-4 place-items-center rounded border",
                                picked
                                  ? "border-accent bg-accent text-accent-foreground"
                                  : "border-border",
                              )}
                            >
                              {picked && <span className="text-[10px]">✓</span>}
                            </span>
                            <FileText className="h-3.5 w-3.5 text-muted-foreground" />
                            <span className="truncate">{d.title}</span>
                          </button>
                        );
                      })
                    )}
                  </div>
                )}
                {source === "flashcards" && (
                  <Select value={deckId} onValueChange={setDeckId}>
                    <SelectTrigger>
                      <SelectValue placeholder="Choose a deck" />
                    </SelectTrigger>
                    <SelectContent>
                      {(decks.data ?? []).map((d) => (
                        <SelectItem key={d.id} value={d.id}>
                          {d.title}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
                {source === "notes" && (
                  <Select value={summaryId} onValueChange={setSummaryId}>
                    <SelectTrigger>
                      <SelectValue placeholder="Choose saved notes" />
                    </SelectTrigger>
                    <SelectContent>
                      {(summaries.data ?? []).map((s) => (
                        <SelectItem key={s.id} value={s.id}>
                          {s.documents?.title ?? "Notes"} — {s.content.slice(0, 40)}…
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </div>
            </Section>

            {/* Question types */}
            <Section title="Question Types">
              <div className="flex flex-wrap gap-2">
                {QUESTION_TYPES.map((t) => {
                  const active = types.includes(t.value);
                  return (
                    <button
                      key={t.value}
                      onClick={() => toggleType(t.value)}
                      title={t.hint}
                      className={cn(
                        "rounded-full border px-3 py-1.5 text-xs font-medium transition-all",
                        active
                          ? "border-accent bg-accent text-accent-foreground shadow-sm"
                          : "border-border bg-card text-muted-foreground hover:border-accent/50",
                      )}
                    >
                      {t.label}
                    </button>
                  );
                })}
              </div>
            </Section>

            {/* Difficulty + count + time */}
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <Label className="text-xs">Difficulty</Label>
                <Select
                  value={difficulty}
                  onValueChange={(v) => setDifficulty(v as Difficulty | "mixed")}
                >
                  <SelectTrigger className="mt-1.5">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {DIFFICULTIES.map((d) => (
                      <SelectItem key={d.value} value={d.value}>
                        {d.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs">Questions · {count}</Label>
                <Slider
                  className="mt-3"
                  min={3}
                  max={40}
                  step={1}
                  value={[count]}
                  onValueChange={([v]) => setCount(v)}
                />
              </div>
              <div>
                <Label className="text-xs">Time Limit · {minutes}m</Label>
                <Slider
                  className="mt-3"
                  min={1}
                  max={120}
                  step={1}
                  value={[minutes]}
                  onValueChange={([v]) => setMinutes(v)}
                />
              </div>
            </div>

            {/* Options */}
            <Section title="Options">
              <div className="grid gap-2 sm:grid-cols-2">
                {OPTION_ROWS.map((row) => (
                  <label
                    key={row.key}
                    className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card px-3 py-2"
                  >
                    <span>
                      <span className="block text-sm font-medium">{row.label}</span>
                      <span className="block text-[11px] text-muted-foreground">{row.hint}</span>
                    </span>
                    <Switch
                      checked={opts[row.key]}
                      onCheckedChange={(v) => setOpts((o) => ({ ...o, [row.key]: v }))}
                    />
                  </label>
                ))}
              </div>
            </Section>

            <Button
              size="lg"
              className="w-full rounded-xl"
              onClick={generate}
              disabled={!sourceReady}
            >
              <Sparkles className="mr-2 h-4 w-4" /> Generate Quiz
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="mb-2 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
        {title}
      </div>
      {children}
    </div>
  );
}

function GeneratingState({ count }: { count: number }) {
  return (
    <div className="flex flex-col items-center justify-center gap-4 py-16 text-center">
      <div className="relative">
        <span className="grid h-20 w-20 place-items-center rounded-3xl bg-accent/10">
          <Loader2 className="h-10 w-10 animate-spin text-accent" />
        </span>
        <span className="absolute -right-2 -top-2 grid h-8 w-8 place-items-center rounded-full bg-card shadow-md">
          <Sparkles className="h-4 w-4 text-accent" />
        </span>
      </div>
      <div>
        <h3 className="font-display text-lg">Crafting {count} questions…</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          Analysing your material and writing tailored questions.
        </p>
      </div>
    </div>
  );
}
