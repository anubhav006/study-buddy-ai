import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { ArrowLeft, BookOpen, FileText, Loader2, MessagesSquare, Sparkles } from "lucide-react";
import { toast } from "sonner";
import ReactMarkdown from "react-markdown";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { useServerFn } from "@tanstack/react-start";
import { generateSummary, generateFlashcards, generateQuiz } from "@/lib/ai.functions";

export const Route = createFileRoute("/_app/documents/$docId")({
  head: () => ({ meta: [{ title: "Document — DocTutor" }] }),
  component: DocumentDetail,
});

function DocumentDetail() {
  const { docId } = Route.useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [busy, setBusy] = useState<string | null>(null);

  const sumFn = useServerFn(generateSummary);
  const fcFn = useServerFn(generateFlashcards);
  const qzFn = useServerFn(generateQuiz);

  const doc = useQuery({
    queryKey: ["document", docId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("documents")
        .select("*")
        .eq("id", docId)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const summary = useQuery({
    queryKey: ["summary", docId],
    queryFn: async () => {
      const { data } = await supabase
        .from("summaries")
        .select("*")
        .eq("document_id", docId)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      return data;
    },
  });

  async function makeSummary() {
    try {
      setBusy("summary");
      await sumFn({ data: { documentId: docId, style: "concise" } });
      await qc.invalidateQueries({ queryKey: ["summary", docId] });
      toast.success("Summary ready");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to summarize");
    } finally {
      setBusy(null);
    }
  }

  async function makeFlashcards() {
    try {
      setBusy("flashcards");
      const res = await fcFn({ data: { documentId: docId, count: 12 } });
      toast.success(`Created ${res.count} flashcards`);
      navigate({ to: "/flashcards", search: { deck: res.deckId } });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(null);
    }
  }

  async function makeQuiz() {
    try {
      setBusy("quiz");
      const res = await qzFn({ data: { documentId: docId, count: 8 } });
      toast.success("Quiz ready");
      navigate({ to: "/quizzes/$quizId", params: { quizId: res.quizId } });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(null);
    }
  }

  if (doc.isLoading) return <p className="text-sm text-muted-foreground">Loading…</p>;
  if (!doc.data) return <p className="text-sm text-muted-foreground">Document not found.</p>;

  return (
    <div className="mx-auto min-w-0 max-w-5xl space-y-6 sm:space-y-8">
      <div>
        <Link
          to="/documents"
          className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to library
        </Link>
        <h1 className="page-title break-words font-display">{doc.data.title}</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {doc.data.file_type.toUpperCase()} · {(doc.data.char_count ?? 0).toLocaleString()}{" "}
          characters
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 lg:grid-cols-4">
        <Button asChild variant="default" className="justify-start">
          <Link to="/chat/$docId" params={{ docId }}>
            <MessagesSquare className="mr-2 h-4 w-4" /> Chat
          </Link>
        </Button>
        <Button
          onClick={makeSummary}
          disabled={busy !== null}
          variant="secondary"
          className="justify-start"
        >
          {busy === "summary" ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <Sparkles className="mr-2 h-4 w-4" />
          )}
          Summarize
        </Button>
        <Button
          onClick={makeFlashcards}
          disabled={busy !== null}
          variant="secondary"
          className="justify-start"
        >
          {busy === "flashcards" ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <BookOpen className="mr-2 h-4 w-4" />
          )}
          Flashcards
        </Button>
        <Button
          onClick={makeQuiz}
          disabled={busy !== null}
          variant="secondary"
          className="justify-start"
        >
          {busy === "quiz" ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <FileText className="mr-2 h-4 w-4" />
          )}
          Quiz
        </Button>
      </div>

      <section>
        <h2 className="mb-3 font-display text-2xl">Summary</h2>
        {summary.data ? (
          <Card className="min-w-0 p-4 sm:p-6">
            <div className="prose prose-sm max-w-none break-words dark:prose-invert">
              <ReactMarkdown>{summary.data.content}</ReactMarkdown>
            </div>
          </Card>
        ) : (
          <Card className="p-4 text-sm text-muted-foreground sm:p-6">
            No summary yet. Click <span className="font-medium">Summarize</span> to generate one.
          </Card>
        )}
      </section>
    </div>
  );
}
