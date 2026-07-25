"use client";

import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { EditorContent, useEditor, useEditorState, type Editor } from "@tiptap/react";
import { format } from "date-fns";
import {
  AlertCircle,
  Check,
  Cloud,
  Copy,
  Download,
  FileDown,
  FileText,
  FileUp,
  Link2,
  Link2Off,
  Loader2,
  Maximize2,
  Minimize2,
  MoreHorizontal,
  Printer,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { supabase } from "@/integrations/supabase/client";
import { noteExtensions } from "@/lib/notes/tiptap-extensions";
import { markdownToHtml } from "@/lib/notes/markdown";
import { buildShareUrl, exportDocx, exportMarkdown, exportPdf } from "@/lib/notes/export";
import { cn } from "@/lib/utils";
import { useNoteAutosave, type SaveStatus } from "./use-note-autosave";
import { EditorToolbar } from "./editor-toolbar";

type FullNote = {
  id: string;
  title: string;
  content: unknown;
  content_text: string;
  word_count: number;
  share_token: string | null;
  document_id: string | null;
  subject: string | null;
  last_edited_at: string;
};

/**
 * Center panel: title + toolbar + Tiptap editor + status footer.
 * `draftHtml` (AI draft from the create dialog) is inserted once on first load.
 */
export function NoteEditor({
  noteId,
  draftHtml,
  onDraftConsumed,
  onEditorReady,
  flushRef,
  fullscreen = false,
  onToggleFullscreen,
  onOpenAi,
}: {
  noteId: string;
  draftHtml?: string;
  onDraftConsumed: () => void;
  onEditorReady: (editor: Editor | null) => void;
  /** Filled with the autosave flush so the AI panel can persist before server reads. */
  flushRef: React.MutableRefObject<() => Promise<void>>;
  fullscreen?: boolean;
  onToggleFullscreen?: () => void;
  /** In fullscreen the side panel is hidden — this opens the AI sheet instead. */
  onOpenAi?: () => void;
}) {
  const qc = useQueryClient();
  const [title, setTitle] = useState("");

  const note = useQuery({
    queryKey: ["note", noteId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("notes")
        .select(
          "id, title, content, content_text, word_count, share_token, document_id, subject, last_edited_at",
        )
        .eq("id", noteId)
        .maybeSingle();
      if (error) throw error;
      if (!data) throw new Error("Note not found");
      return data as FullNote;
    },
  });

  const editor = useEditor(
    {
      extensions: noteExtensions(),
      content: null,
      editorProps: {
        attributes: {
          class: "focus:outline-none min-h-[50vh] px-1 pb-24",
          spellcheck: "true",
        },
      },
    },
    [noteId],
  );

  const { status, lastSavedAt, flush } = useNoteAutosave(noteId, editor, title);
  flushRef.current = flush;

  // Load fetched content into the editor exactly once per note.
  const loadedFor = useRef<string | null>(null);
  useEffect(() => {
    if (!editor || !note.data || loadedFor.current === noteId) return;
    loadedFor.current = noteId;
    setTitle(note.data.title);
    // setContent without emitting update — loading isn't an edit.
    editor.commands.setContent((note.data.content as never) ?? "", { emitUpdate: false });
    if (draftHtml) {
      // AI draft from "generate from document": insert and let autosave persist it.
      editor.commands.insertContent(draftHtml);
      onDraftConsumed();
    }
  }, [editor, note.data, noteId, draftHtml, onDraftConsumed]);

  useEffect(() => {
    onEditorReady(editor);
    return () => onEditorReady(null);
  }, [editor, onEditorReady]);

  const shareMutation = useMutation({
    mutationFn: async (enable: boolean) => {
      const token = enable ? crypto.randomUUID().replace(/-/g, "") : null;
      const { error } = await supabase
        .from("notes")
        .update({ share_token: token })
        .eq("id", noteId);
      if (error) throw error;
      return token;
    },
    onSuccess: (token) => {
      qc.setQueryData(["note", noteId], (prev: FullNote | undefined) =>
        prev ? { ...prev, share_token: token } : prev,
      );
      qc.invalidateQueries({ queryKey: ["notes"] });
      if (token) {
        void navigator.clipboard.writeText(buildShareUrl(token));
        toast.success("Share link copied to clipboard");
      } else {
        toast.success("Sharing disabled");
      }
    },
    onError: () => toast.error("Couldn't update sharing"),
  });

  // Markdown import — appends the parsed file at the end of the note.
  const importRef = useRef<HTMLInputElement>(null);
  async function importMarkdown(file: File) {
    if (!editor) return;
    try {
      const text = await file.text();
      editor.chain().focus("end").insertContent(markdownToHtml(text)).run();
      toast.success(`Imported "${file.name}"`);
    } catch {
      toast.error("Couldn't read that file");
    }
  }

  if (note.isLoading) return <EditorSkeleton />;

  if (note.isError) {
    return (
      <div className="flex min-h-[400px] flex-col items-center justify-center rounded-[20px] border border-dashed border-border p-12 text-center">
        <AlertCircle className="h-8 w-8 text-destructive" />
        <h2 className="mt-3 font-display text-lg">Couldn't load this note</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          It may have been deleted, or your connection dropped.
        </p>
        <Button variant="outline" className="mt-4" onClick={() => note.refetch()}>
          Try again
        </Button>
      </div>
    );
  }

  const data = note.data!;
  const shared = !!data.share_token;

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* Title row */}
      <div className="mb-2 flex min-w-0 items-start gap-1.5 sm:gap-2">
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Untitled note"
          aria-label="Note title"
          className="min-w-0 flex-1 bg-transparent font-display text-xl font-semibold tracking-tight outline-none placeholder:text-muted-foreground/50 sm:text-2xl"
        />
        <SaveIndicator status={status} lastSavedAt={lastSavedAt} />
        {onOpenAi && (
          <Button
            variant="outline"
            size="icon"
            className="mt-0.5 h-11 w-11 shrink-0 rounded-lg sm:h-8 sm:w-8"
            onClick={onOpenAi}
            aria-label="Open AI assistant"
          >
            <Sparkles className="h-4 w-4 text-accent" />
          </Button>
        )}
        {onToggleFullscreen && (
          <Button
            variant="outline"
            size="icon"
            className="mt-0.5 h-11 w-11 shrink-0 rounded-lg sm:h-8 sm:w-8"
            onClick={onToggleFullscreen}
            aria-label={fullscreen ? "Exit full page" : "Full page"}
            title={fullscreen ? "Exit full page (Esc)" : "Full page"}
          >
            {fullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </Button>
        )}
        <NoteMenu
          shared={shared}
          sharePending={shareMutation.isPending}
          onShareToggle={() => shareMutation.mutate(!shared)}
          onCopyShareLink={() => {
            if (data.share_token) {
              void navigator.clipboard.writeText(buildShareUrl(data.share_token));
              toast.success("Share link copied");
            }
          }}
          onImport={() => importRef.current?.click()}
          onExportMd={() => {
            void flush();
            exportMarkdown({ title, content: editor?.getJSON() });
          }}
          onExportPdf={() =>
            editor && exportPdf({ title, content: editor.getJSON() }, editor.getHTML())
          }
          onExportDoc={() =>
            editor && exportDocx({ title, content: editor.getJSON() }, editor.getHTML())
          }
        />
      </div>

      <input
        ref={importRef}
        type="file"
        accept=".md,.markdown,.txt,text/markdown,text/plain"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void importMarkdown(f);
          e.target.value = "";
        }}
      />

      {editor && (
        <div className="sticky top-0 z-10 -mx-1 px-1 pb-2">
          <EditorToolbar editor={editor} />
        </div>
      )}

      {/* Editor surface */}
      <div className="note-editor touch-scroll min-h-0 flex-1 overflow-y-auto rounded-[20px] border border-border bg-card px-4 py-4 shadow-sm sm:px-8 sm:py-6">
        <EditorContent editor={editor} className="h-full" />
      </div>

      {editor && <EditorFooter editor={editor} lastEdited={data.last_edited_at} shared={shared} />}
    </div>
  );
}

/* ── Bits ─────────────────────────────────────────────────────────────── */

function SaveIndicator({ status, lastSavedAt }: { status: SaveStatus; lastSavedAt: Date | null }) {
  return (
    <span
      className={cn(
        "mt-1.5 hidden shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium sm:inline-flex",
        status === "error"
          ? "bg-destructive/10 text-destructive"
          : "bg-muted text-muted-foreground",
      )}
      aria-live="polite"
    >
      {status === "saving" ? (
        <>
          <Loader2 className="h-3 w-3 animate-spin" /> Saving…
        </>
      ) : status === "error" ? (
        <>
          <AlertCircle className="h-3 w-3" /> Save failed
        </>
      ) : status === "saved" && lastSavedAt ? (
        <>
          <Check className="h-3 w-3 text-accent" /> Saved {format(lastSavedAt, "HH:mm")}
        </>
      ) : (
        <>
          <Cloud className="h-3 w-3" /> Synced
        </>
      )}
    </span>
  );
}

function NoteMenu({
  shared,
  sharePending,
  onShareToggle,
  onCopyShareLink,
  onImport,
  onExportMd,
  onExportPdf,
  onExportDoc,
}: {
  shared: boolean;
  sharePending: boolean;
  onShareToggle: () => void;
  onCopyShareLink: () => void;
  onImport: () => void;
  onExportMd: () => void;
  onExportPdf: () => void;
  onExportDoc: () => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          size="icon"
          className="mt-0.5 h-11 w-11 shrink-0 rounded-lg sm:h-8 sm:w-8"
          aria-label="Note actions"
        >
          <MoreHorizontal className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52">
        <DropdownMenuLabel className="text-xs text-muted-foreground">Share</DropdownMenuLabel>
        <DropdownMenuItem onClick={onShareToggle} disabled={sharePending}>
          {shared ? (
            <>
              <Link2Off className="mr-2 h-4 w-4" /> Disable share link
            </>
          ) : (
            <>
              <Link2 className="mr-2 h-4 w-4" /> Create share link
            </>
          )}
        </DropdownMenuItem>
        {shared && (
          <DropdownMenuItem onClick={onCopyShareLink}>
            <Copy className="mr-2 h-4 w-4" /> Copy share link
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuLabel className="text-xs text-muted-foreground">File</DropdownMenuLabel>
        <DropdownMenuItem onClick={onImport}>
          <FileUp className="mr-2 h-4 w-4" /> Import Markdown
        </DropdownMenuItem>
        <DropdownMenuItem onClick={onExportMd}>
          <FileDown className="mr-2 h-4 w-4" /> Export Markdown
        </DropdownMenuItem>
        <DropdownMenuItem onClick={onExportPdf}>
          <Printer className="mr-2 h-4 w-4" /> Export PDF
        </DropdownMenuItem>
        <DropdownMenuItem onClick={onExportDoc}>
          <Download className="mr-2 h-4 w-4" /> Export Word (.doc)
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function EditorFooter({
  editor,
  lastEdited,
  shared,
}: {
  editor: Editor;
  lastEdited: string;
  shared: boolean;
}) {
  const counts = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      words: e.storage.characterCount.words(),
      chars: e.storage.characterCount.characters(),
    }),
  });

  return (
    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 px-1 text-[11px] text-muted-foreground">
      <span>
        {counts.words} words · {counts.chars} characters
      </span>
      {shared && (
        <span className="inline-flex items-center gap-1 text-accent">
          <Link2 className="h-3 w-3" /> Shared
        </span>
      )}
      <span className="sm:ml-auto inline-flex items-center gap-1">
        <FileText className="h-3 w-3" />
        Edited {format(new Date(lastEdited), "MMM d, HH:mm")}
      </span>
    </div>
  );
}

function EditorSkeleton() {
  return (
    <div className="space-y-3">
      <Skeleton className="h-9 w-2/3 rounded-lg" />
      <Skeleton className="h-10 w-full rounded-xl" />
      <div className="space-y-2 rounded-[20px] border border-border bg-card p-6">
        <Skeleton className="h-5 w-1/2" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-11/12" />
        <Skeleton className="h-4 w-4/5" />
        <Skeleton className="h-40 w-full rounded-xl" />
      </div>
    </div>
  );
}
