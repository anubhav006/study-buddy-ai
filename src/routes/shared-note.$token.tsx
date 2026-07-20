import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { EditorContent, useEditor } from "@tiptap/react";
import { format } from "date-fns";
import { FileQuestion } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { BrandMark, BrandWordmark } from "@/components/brand";
import { Skeleton } from "@/components/ui/skeleton";
import { supabase } from "@/integrations/supabase/client";
import { noteExtensions } from "@/lib/notes/tiptap-extensions";

type SharedNote = {
  title: string;
  content: unknown;
  content_text: string;
  word_count: number;
  subject: string | null;
  tags: string[];
  updated_at: string;
};

export const Route = createFileRoute("/shared-note/$token")({
  ssr: false,
  head: () => ({
    meta: [{ title: "Shared note — DocTutor" }, { name: "robots", content: "noindex" }],
  }),
  component: SharedNotePage,
});

function SharedNotePage() {
  const { token } = Route.useParams();

  const note = useQuery({
    queryKey: ["shared-note", token],
    retry: false,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_shared_note", { p_token: token });
      if (error) throw error;
      const row = (data as SharedNote[] | null)?.[0];
      if (!row) throw new Error("Note not found");
      return row;
    },
  });

  // Read-only editor so shared notes render exactly like the workspace (tables, tasks, math).
  const editor = useEditor({
    extensions: noteExtensions(""),
    content: null,
    editable: false,
  });

  const loaded = useRef(false);
  useEffect(() => {
    if (!editor || !note.data || loaded.current) return;
    loaded.current = true;
    editor.commands.setContent((note.data.content as never) ?? "", { emitUpdate: false });
  }, [editor, note.data]);

  return (
    <div className="min-h-screen bg-background paper-grain">
      <header className="border-b border-border bg-card/70 backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-6 py-3">
          <Link to="/" className="group/brand flex items-center gap-2">
            <BrandMark size="sm" />
            <BrandWordmark className="text-lg" />
          </Link>
          <Button asChild size="sm" variant="outline" className="rounded-lg">
            <Link to="/auth">Try DocTutor</Link>
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-6 py-10">
        {note.isLoading ? (
          <div className="space-y-3">
            <Skeleton className="h-9 w-2/3 rounded-lg" />
            <Skeleton className="h-4 w-1/3" />
            <Skeleton className="mt-6 h-4 w-full" />
            <Skeleton className="h-4 w-11/12" />
            <Skeleton className="h-4 w-4/5" />
          </div>
        ) : note.isError ? (
          <div className="flex flex-col items-center py-24 text-center">
            <span className="grid h-16 w-16 place-items-center rounded-2xl bg-muted">
              <FileQuestion className="h-8 w-8 text-muted-foreground" />
            </span>
            <h1 className="mt-4 font-display text-2xl">This note isn't available</h1>
            <p className="mt-2 max-w-sm text-sm text-muted-foreground">
              The link may be wrong, or the owner stopped sharing this note.
            </p>
          </div>
        ) : (
          <article>
            <h1 className="font-display text-3xl font-semibold tracking-tight">
              {note.data!.title}
            </h1>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              {note.data!.subject && <Badge variant="secondary">{note.data!.subject}</Badge>}
              {note.data!.tags.map((t) => (
                <Badge key={t} variant="outline" className="text-[10px]">
                  {t}
                </Badge>
              ))}
              <span>
                {note.data!.word_count} words · updated{" "}
                {format(new Date(note.data!.updated_at), "MMM d, yyyy")}
              </span>
            </div>
            <div className="note-editor mt-8">
              <EditorContent editor={editor} />
            </div>
          </article>
        )}
      </main>
    </div>
  );
}
