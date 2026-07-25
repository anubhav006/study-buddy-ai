import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { Editor } from "@tiptap/react";
import { NotebookPen, PanelLeft, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { supabase } from "@/integrations/supabase/client";
import { NotesListPanel } from "@/components/notes/notes-list-panel";
import { NoteEditor } from "@/components/notes/note-editor";
import { NoteAiPanel } from "@/components/notes/note-ai-panel";
import { NoteStatsStrip } from "@/components/notes/note-stats-strip";
import { NotesEmptyState } from "@/components/notes/notes-empty-state";
import { NOTES_SELECT, type NoteListRow, type NotesFilter } from "@/components/notes/types";
import { cn } from "@/lib/utils";

type NotesSearch = { note?: string };

export const Route = createFileRoute("/_app/notes/")({
  head: () => ({ meta: [{ title: "Notes — DocTutor" }] }),
  validateSearch: (search: Record<string, unknown>): NotesSearch => ({
    note: typeof search.note === "string" ? search.note : undefined,
  }),
  component: NotesWorkspace,
});

function NotesWorkspace() {
  const { note } = Route.useSearch();
  const navigate = useNavigate();
  const qc = useQueryClient();

  const [filter, setFilter] = useState<NotesFilter>("all");
  const [folder, setFolder] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [listSheet, setListSheet] = useState(false);
  const [aiSheet, setAiSheet] = useState(false);
  // Focus mode: the editor section expands into a full-viewport overlay.
  const [focus, setFocus] = useState(false);
  // AI draft HTML from "generate from document" — inserted by the editor once.
  const [draftHtml, setDraftHtml] = useState<string | undefined>(undefined);
  const [editor, setEditor] = useState<Editor | null>(null);
  const flushRef = useRef<() => Promise<void>>(async () => {});

  const selectNote = useCallback(
    (id: string | null, draft?: string) => {
      setListSheet(false);
      setDraftHtml(draft);
      // A note may have just been created — refetch the list so the editor's
      // gate and the sidebar both see it immediately.
      void qc.invalidateQueries({ queryKey: ["notes"] });
      navigate({ to: "/notes", search: id ? { note: id } : {} });
    },
    [navigate, qc],
  );

  const onFilterChange = useCallback(
    (patch: { filter?: NotesFilter; folder?: string | null; q?: string }) => {
      if (patch.filter !== undefined) setFilter(patch.filter);
      if (patch.folder !== undefined) setFolder(patch.folder);
      if (patch.q !== undefined) setQ(patch.q);
    },
    [],
  );

  // Escape leaves focus mode (unless a sheet/dialog on top is handling it).
  useEffect(() => {
    if (!focus) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !aiSheet) setFocus(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [focus, aiSheet]);

  // Focus mode without a note makes no sense; also reset when switching away.
  useEffect(() => {
    if (!note) setFocus(false);
  }, [note]);

  // One list query powers the stats strip, the empty-state gate, and the panel.
  const notes = useQuery({
    queryKey: ["notes"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("notes")
        .select(NOTES_SELECT)
        .order("is_pinned", { ascending: false })
        .order("last_edited_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as NoteListRow[];
    },
  });

  if (notes.isSuccess && notes.data.length === 0) {
    return <NotesEmptyState onCreated={(id, draft) => selectNote(id, draft)} />;
  }

  const selected = note ?? null;
  const selectedRow = notes.data?.find((n) => n.id === selected);

  const listPanel = (
    <NotesListPanel
      selectedNoteId={selected}
      filter={filter}
      folder={folder}
      q={q}
      onSelect={(id) => selectNote(id ?? null)}
      onFilterChange={onFilterChange}
    />
  );

  const aiPanel = selected ? (
    <NoteAiPanel
      key={selected}
      noteId={selected}
      documentId={selectedRow?.document_id ?? null}
      editor={editor}
      flush={() => flushRef.current()}
    />
  ) : null;

  return (
    <div className="-mt-2">
      <NoteStatsStrip notes={notes.data} loading={notes.isLoading} />

      {/* Mobile / tablet controls */}
      <div className="mb-3 flex items-center justify-between gap-2 xl:hidden">
        <Sheet open={listSheet} onOpenChange={setListSheet}>
          <Button variant="outline" size="sm" onClick={() => setListSheet(true)}>
            <PanelLeft className="mr-2 h-4 w-4" /> Notes
          </Button>
          <SheetContent side="left" className="w-[min(92vw,360px)] max-w-none p-4">
            <SheetTitle className="mb-3 font-display text-lg">Notes</SheetTitle>
            <div className="h-[calc(100dvh-6rem)]">{listPanel}</div>
          </SheetContent>
        </Sheet>

        {selected && (
          <Button
            variant="default"
            size="sm"
            onClick={() => setAiSheet(true)}
            className="fixed bottom-4 right-4 z-30 rounded-full shadow-xl sm:static sm:rounded-md sm:shadow-sm"
          >
            <Sparkles className="mr-2 h-4 w-4" /> AI Assistant
          </Button>
        )}
      </div>

      {/* AI sheet — used by mobile and by focus mode at any viewport. */}
      {selected && (
        <Sheet open={aiSheet} onOpenChange={setAiSheet}>
          <SheetContent
            side="right"
            className="z-[60] w-full max-w-none p-4 sm:w-[min(92vw,400px)] sm:max-w-none"
          >
            <SheetTitle className="mb-3 font-display text-lg">AI Assistant</SheetTitle>
            <div className="h-[calc(100dvh-6rem)]">{aiPanel}</div>
          </SheetContent>
        </Sheet>
      )}

      {/* Workspace grid */}
      <div className="grid gap-6 xl:grid-cols-[minmax(250px,280px)_minmax(0,1fr)_minmax(270px,300px)]">
        <aside className="hidden xl:block">
          <div className="sticky top-6 h-[calc(100vh-14rem)]">{listPanel}</div>
        </aside>

        {/*
         * Same DOM node in both modes — toggling classes (not remounting)
         * keeps the Tiptap instance, cursor, and pending autosave intact.
         */}
        <section
          className={cn(
            "min-w-0",
            focus
              ? "paper-grain fixed inset-0 z-50 overflow-hidden bg-background px-4 py-4 sm:px-8 sm:py-6"
              : "h-[calc(100dvh-13rem)] min-h-[520px] xl:h-[calc(100dvh-14rem)]",
          )}
        >
          <div className={cn("h-full", focus && "mx-auto flex h-full max-w-4xl flex-col")}>
            {selected ? (
              <NoteEditor
                key={selected}
                noteId={selected}
                draftHtml={draftHtml}
                onDraftConsumed={() => setDraftHtml(undefined)}
                onEditorReady={setEditor}
                flushRef={flushRef}
                fullscreen={focus}
                onToggleFullscreen={() => setFocus((f) => !f)}
                onOpenAi={focus ? () => setAiSheet(true) : undefined}
              />
            ) : (
              <SelectNotePrompt onOpenList={() => setListSheet(true)} />
            )}
          </div>
        </section>

        <aside className="hidden xl:block">
          <div className="sticky top-6 h-[calc(100vh-14rem)]">
            {aiPanel ?? <AiPanelPlaceholder />}
          </div>
        </aside>
      </div>
    </div>
  );
}

function SelectNotePrompt({ onOpenList }: { onOpenList: () => void }) {
  return (
    <div className="flex h-full min-h-[360px] flex-col items-center justify-center rounded-[20px] border border-dashed border-border p-6 text-center sm:p-10">
      <span className="grid h-16 w-16 place-items-center rounded-2xl bg-accent/10">
        <NotebookPen className="h-8 w-8 text-accent" />
      </span>
      <h2 className="mt-4 font-display text-xl">Pick a note to start writing</h2>
      <p className="mt-1 max-w-xs text-sm text-muted-foreground">
        Select a note from the list, or create a new one — blank or drafted by AI from a document.
      </p>
      <Button variant="outline" className="mt-5 xl:hidden" onClick={onOpenList}>
        Browse notes
      </Button>
    </div>
  );
}

function AiPanelPlaceholder() {
  return (
    <div className="flex h-full flex-col items-center justify-center rounded-[20px] border border-dashed border-border p-8 text-center">
      <span className="grid h-12 w-12 place-items-center rounded-xl bg-accent/10">
        <Sparkles className="h-6 w-6 text-accent" />
      </span>
      <p className="mt-3 text-sm font-medium">AI Assistant</p>
      <p className="mt-1 text-xs text-muted-foreground">
        Open a note to summarize, rewrite, generate flashcards, quizzes, and more.
      </p>
    </div>
  );
}
