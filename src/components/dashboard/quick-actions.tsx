import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  ClipboardCheck,
  Layers,
  Loader2,
  MessageCircle,
  Sparkles,
  UploadCloud,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { generateSummary, generateFlashcards, generateQuiz } from "@/lib/ai.functions";
import { cn } from "@/lib/utils";

type ActionKey = "upload" | "ask" | "quiz" | "flashcards" | "summary";

type Action = {
  key: ActionKey;
  shortcut: string;
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
  cta: string;
  color: string;
};

const ACTIONS: Action[] = [
  {
    key: "upload",
    shortcut: "U",
    icon: UploadCloud,
    title: "Upload Document",
    description: "Upload a PDF, DOCX, or PPT to start learning.",
    cta: "Upload",
    color: "#3b82f6",
  },
  {
    key: "ask",
    shortcut: "A",
    icon: MessageCircle,
    title: "Ask AI",
    description: "Ask questions about any uploaded document.",
    cta: "Start Chat",
    color: "#8b5cf6",
  },
  {
    key: "quiz",
    shortcut: "Q",
    icon: ClipboardCheck,
    title: "Generate Quiz",
    description: "Create AI-generated quizzes from your notes.",
    cta: "Generate",
    color: "#10b981",
  },
  {
    key: "flashcards",
    shortcut: "F",
    icon: Layers,
    title: "Create Flashcards",
    description: "Turn important concepts into flashcards.",
    cta: "Create",
    color: "#f97316",
  },
  {
    key: "summary",
    shortcut: "S",
    icon: Sparkles,
    title: "AI Summary",
    description: "Generate concise summaries instantly.",
    cta: "Summarize",
    color: "#ec4899",
  },
];

export function QuickActions() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [busy, setBusy] = useState<ActionKey | null>(null);

  const sumFn = useServerFn(generateSummary);
  const fcFn = useServerFn(generateFlashcards);
  const qzFn = useServerFn(generateQuiz);

  // Most recent document — the target for the one-click AI actions.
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

  function requireDoc(): string | null {
    const id = latest.data;
    if (!id) {
      toast.info("Upload a document first to use this action.");
      navigate({ to: "/documents" });
      return null;
    }
    return id;
  }

  async function run(key: ActionKey) {
    if (busy) return;
    try {
      if (key === "upload") {
        navigate({ to: "/documents" });
        return;
      }
      const docId = requireDoc();
      if (!docId) return;

      if (key === "ask") {
        navigate({ to: "/chat/$docId", params: { docId } });
        return;
      }

      setBusy(key);
      if (key === "summary") {
        await sumFn({ data: { documentId: docId, style: "concise" } });
        toast.success("Summary ready");
        navigate({ to: "/documents/$docId", params: { docId } });
      } else if (key === "flashcards") {
        const res = await fcFn({ data: { documentId: docId, count: 12 } });
        toast.success(`Created ${res.count} flashcards`);
        navigate({ to: "/flashcards", search: { deck: res.deckId } });
      } else if (key === "quiz") {
        const res = await qzFn({ data: { documentId: docId, count: 8 } });
        toast.success("Quiz ready");
        navigate({ to: "/quizzes/$quizId", params: { quizId: res.quizId } });
      }
      qc.invalidateQueries({ queryKey: ["doc-workspace"] });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setBusy(null);
    }
  }

  // Keyboard shortcuts (U / A / Q / F / S), ignored while typing.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const el = e.target as HTMLElement | null;
      if (el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))) return;
      const action = ACTIONS.find((a) => a.shortcut.toLowerCase() === e.key.toLowerCase());
      if (!action) return;
      e.preventDefault();
      run(action.key);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [busy, latest.data]);

  return (
    <TooltipProvider delayDuration={200}>
      <section className="space-y-4">
        <div>
          <h2 className="font-display text-2xl">Quick Actions</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Everything you need to study smarter with AI.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 md:grid-cols-3 xl:grid-cols-5">
          {ACTIONS.map((action) => (
            <ActionCard
              key={action.key}
              action={action}
              busy={busy === action.key}
              disabled={!!busy && busy !== action.key}
              onRun={() => run(action.key)}
            />
          ))}
        </div>
      </section>
    </TooltipProvider>
  );
}

function ActionCard({
  action,
  busy,
  disabled,
  onRun,
}: {
  action: Action;
  busy: boolean;
  disabled: boolean;
  onRun: () => void;
}) {
  const { icon: Icon, title, description, cta, color, shortcut } = action;

  return (
    <div
      className={cn(
        "group relative flex min-w-0 flex-col rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-5",
        "transition-all duration-[250ms] hover:-translate-y-1 hover:shadow-lg active:scale-[0.98]",
      )}
    >
      {/* Keyboard shortcut hint */}
      <kbd
        className="absolute right-3 top-3 hidden h-5 min-w-5 place-items-center rounded border border-border bg-muted px-1 text-[10px] font-medium text-muted-foreground sm:grid"
        aria-hidden
      >
        {shortcut}
      </kbd>

      <Tooltip>
        <TooltipTrigger asChild>
          <span
            className="grid h-12 w-12 place-items-center rounded-full transition-transform duration-[250ms] group-hover:scale-110"
            style={{ backgroundColor: `${color}1a`, color }}
          >
            <Icon className="h-6 w-6" />
          </span>
        </TooltipTrigger>
        <TooltipContent className="max-w-52 text-center">{description}</TooltipContent>
      </Tooltip>

      <h3 className="mt-4 font-medium leading-tight">{title}</h3>
      <p className="mt-1 flex-1 text-xs text-muted-foreground">{description}</p>

      <Button
        onClick={onRun}
        disabled={disabled || busy}
        aria-label={`${title} (shortcut ${shortcut})`}
        aria-keyshortcuts={shortcut}
        className="mt-4 w-full text-white transition-all hover:brightness-110"
        style={{ backgroundColor: color }}
      >
        {busy ? (
          <>
            <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Working…
          </>
        ) : (
          cta
        )}
      </Button>
    </div>
  );
}
