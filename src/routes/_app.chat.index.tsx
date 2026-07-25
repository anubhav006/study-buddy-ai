import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { formatDistanceToNow } from "date-fns";
import { ArrowRight, FileText, MessagesSquare, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_app/chat/")({
  head: () => ({ meta: [{ title: "AI Chat — DocTutor" }] }),
  component: ChatHub,
});

type DocRow = {
  id: string;
  title: string;
  file_type: string;
  created_at: string;
};

type LastMessage = { document_id: string; content: string; created_at: string };

/**
 * AI Chat hub: pick a document to chat with. Documents with an existing
 * conversation surface first, with their latest exchange as a preview.
 */
function ChatHub() {
  const docs = useQuery({
    queryKey: ["documents"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("documents")
        .select("id, title, file_type, created_at")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as DocRow[];
    },
  });

  // Latest message per document (rows arrive newest-first; first one wins).
  const lastMessages = useQuery({
    queryKey: ["chat-last-messages"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("chat_messages")
        .select("document_id, content, created_at")
        .order("created_at", { ascending: false })
        .limit(200);
      if (error) throw error;
      const byDoc: Record<string, LastMessage> = {};
      for (const m of (data ?? []) as LastMessage[]) {
        if (!byDoc[m.document_id]) byDoc[m.document_id] = m;
      }
      return byDoc;
    },
  });

  const loading = docs.isLoading || lastMessages.isLoading;
  const byDoc = lastMessages.data ?? {};
  const withChat = (docs.data ?? []).filter((d) => byDoc[d.id]);
  const withoutChat = (docs.data ?? []).filter((d) => !byDoc[d.id]);

  return (
    <div className="mx-auto min-w-0 max-w-5xl space-y-6 sm:space-y-8">
      <div>
        <h1 className="page-title font-display">AI Chat</h1>
        <p className="page-copy mt-2 text-muted-foreground">
          Ask questions about any document — summaries, explanations, exam prep.
        </p>
      </div>

      {loading ? (
        <div className="grid gap-3 sm:grid-cols-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-28 rounded-xl" />
          ))}
        </div>
      ) : (docs.data ?? []).length === 0 ? (
        <Card className="flex flex-col items-center px-5 py-10 text-center sm:p-12">
          <span className="grid h-16 w-16 place-items-center rounded-2xl bg-accent/10">
            <MessagesSquare className="h-8 w-8 text-accent" />
          </span>
          <h2 className="mt-4 font-display text-xl">No documents to chat with yet</h2>
          <p className="mt-1 max-w-sm text-sm text-muted-foreground">
            Upload a PDF, DOCX, or TXT file first — then ask the AI anything about it.
          </p>
          <Button asChild className="mt-6">
            <Link to="/documents">
              <Upload className="mr-2 h-4 w-4" /> Upload a document
            </Link>
          </Button>
        </Card>
      ) : (
        <>
          {withChat.length > 0 && (
            <section>
              <h2 className="mb-3 font-display text-2xl">Continue chatting</h2>
              <div className="grid gap-3 sm:grid-cols-2">
                {withChat.map((d) => (
                  <ChatCard key={d.id} doc={d} last={byDoc[d.id]} />
                ))}
              </div>
            </section>
          )}

          {withoutChat.length > 0 && (
            <section>
              <h2 className="mb-3 font-display text-2xl">
                {withChat.length > 0 ? "Start a new chat" : "Pick a document"}
              </h2>
              <div className="grid gap-3 sm:grid-cols-2">
                {withoutChat.map((d) => (
                  <ChatCard key={d.id} doc={d} />
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}

function ChatCard({ doc, last }: { doc: DocRow; last?: LastMessage }) {
  return (
    <Link to="/chat/$docId" params={{ docId: doc.id }} className="group">
      <Card className="flex h-full flex-col gap-2 p-4 transition-all duration-200 group-hover:-translate-y-0.5 group-hover:border-accent/50 group-hover:shadow-md">
        <div className="flex items-center gap-3">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-accent/10">
            <FileText className="h-4 w-4 text-accent" />
          </span>
          <span className="min-w-0 flex-1 truncate font-medium">{doc.title}</span>
          <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground opacity-0 transition-all duration-200 group-hover:translate-x-0.5 group-hover:opacity-100" />
        </div>
        {last ? (
          <>
            <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">
              {last.content}
            </p>
            <p className="mt-auto text-[11px] text-muted-foreground/70">
              {formatDistanceToNow(new Date(last.created_at), { addSuffix: true })}
            </p>
          </>
        ) : (
          <p className="text-xs text-muted-foreground">
            {doc.file_type.toUpperCase()} · No conversation yet — ask your first question.
          </p>
        )}
      </Card>
    </Link>
  );
}
