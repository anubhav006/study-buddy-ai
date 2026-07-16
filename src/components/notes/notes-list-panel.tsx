"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { formatDistanceToNow } from "date-fns";
import {
  Archive,
  ArchiveRestore,
  Copy,
  FileText,
  Folder,
  MoreHorizontal,
  Pin,
  Plus,
  Search,
  Sparkles,
  Star,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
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
import { NOTES_SELECT, type NoteListRow, type NotesFilter } from "./types";
import { NewNoteDialog } from "./new-note-dialog";

const FILTER_TABS: { key: NotesFilter; label: string }[] = [
  { key: "all", label: "All" },
  { key: "favorites", label: "Favorites" },
  { key: "pinned", label: "Pinned" },
  { key: "archived", label: "Archived" },
];

export function NotesListPanel({
  selectedNoteId,
  filter,
  folder,
  q,
  onSelect,
  onFilterChange,
}: {
  selectedNoteId: string | null;
  filter: NotesFilter;
  folder: string | null;
  q: string;
  onSelect: (id: string | null) => void;
  onFilterChange: (patch: { filter?: NotesFilter; folder?: string | null; q?: string }) => void;
}) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [dialog, setDialog] = useState<null | "blank" | "document">(null);
  const [deleteTarget, setDeleteTarget] = useState<NoteListRow | null>(null);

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

  const folders = useMemo(() => {
    const set = new Set<string>();
    for (const n of notes.data ?? []) if (n.folder) set.add(n.folder);
    return [...set].sort();
  }, [notes.data]);

  const rows = useMemo(() => {
    let list = notes.data ?? [];
    list =
      filter === "archived"
        ? list.filter((n) => n.is_archived)
        : list.filter((n) => !n.is_archived);
    if (filter === "favorites") list = list.filter((n) => n.is_favorite);
    if (filter === "pinned") list = list.filter((n) => n.is_pinned);
    if (folder) list = list.filter((n) => n.folder === folder);
    const query = q.trim().toLowerCase();
    if (query) {
      list = list.filter(
        (n) =>
          n.title.toLowerCase().includes(query) ||
          n.content_text.toLowerCase().includes(query) ||
          n.tags.some((t) => t.toLowerCase().includes(query)),
      );
    }
    return list;
  }, [notes.data, filter, folder, q]);

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["notes"] });
    qc.invalidateQueries({ queryKey: ["has-notes"] });
  };

  const patchNote = useMutation({
    mutationFn: async ({ id, patch }: { id: string; patch: Partial<NoteListRow> }) => {
      const { error } = await supabase.from("notes").update(patch).eq("id", id);
      if (error) throw error;
    },
    onSuccess: invalidate,
    onError: () => toast.error("Couldn't update the note"),
  });

  const duplicateNote = useMutation({
    mutationFn: async (note: NoteListRow) => {
      if (!user) throw new Error("Not signed in");
      const { data: full, error: fErr } = await supabase
        .from("notes")
        .select("content")
        .eq("id", note.id)
        .maybeSingle();
      if (fErr) throw fErr;
      const { data, error } = await supabase
        .from("notes")
        .insert({
          user_id: user.id,
          title: `${note.title} (copy)`,
          folder: note.folder,
          subject: note.subject,
          tags: note.tags,
          content: full?.content ?? null,
          content_text: note.content_text,
          word_count: note.word_count,
          document_id: note.document_id,
        })
        .select("id")
        .single();
      if (error) throw error;
      return data.id as string;
    },
    onSuccess: (id) => {
      toast.success("Note duplicated");
      invalidate();
      onSelect(id);
    },
    onError: () => toast.error("Couldn't duplicate the note"),
  });

  const deleteNote = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("notes").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: (_, id) => {
      toast.success("Note deleted");
      invalidate();
      if (id === selectedNoteId) onSelect(null);
    },
    onError: () => toast.error("Couldn't delete the note"),
  });

  const renderNote = (n: NoteListRow) => {
    const active = n.id === selectedNoteId;
    const snippet = n.content_text.slice(0, 120).replace(/\n/g, " ");
    return (
      <div
        key={n.id}
        role="button"
        tabIndex={0}
        onClick={() => onSelect(n.id)}
        onKeyDown={(e) => e.key === "Enter" && onSelect(n.id)}
        className={cn(
          "group w-full cursor-pointer rounded-xl border p-3 text-left transition-all hover:-translate-y-0.5 hover:shadow-md",
          active ? "border-accent bg-accent/5 shadow-sm" : "border-border bg-card",
        )}
      >
        <div className="flex items-start justify-between gap-1.5">
          <span className="line-clamp-1 flex-1 text-sm leading-snug font-medium">{n.title}</span>
          <span className="flex shrink-0 items-center gap-0.5">
            {n.is_pinned && <Pin className="h-3.5 w-3.5 fill-accent text-accent" />}
            {n.is_favorite && <Star className="h-3.5 w-3.5 fill-accent text-accent" />}
            <NoteRowMenu
              note={n}
              onPatch={(patch) => patchNote.mutate({ id: n.id, patch })}
              onDuplicate={() => duplicateNote.mutate(n)}
              onDelete={() => setDeleteTarget(n)}
            />
          </span>
        </div>

        {snippet && (
          <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{snippet}</p>
        )}

        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[10px] text-muted-foreground">
          {n.folder && (
            <span className="inline-flex items-center gap-0.5">
              <Folder className="h-3 w-3" /> {n.folder}
            </span>
          )}
          {n.document_id && <FileText className="h-3 w-3 text-accent" />}
          {n.tags.slice(0, 3).map((t) => (
            <Badge key={t} variant="secondary" className="h-4 px-1.5 text-[9px]">
              {t}
            </Badge>
          ))}
          <span className="ml-auto">
            {formatDistanceToNow(new Date(n.last_edited_at), { addSuffix: true })}
          </span>
        </div>
      </div>
    );
  };

  return (
    <div className="flex h-full flex-col gap-3">
      {/* Create actions */}
      <div className="grid grid-cols-2 gap-2">
        <Button
          variant="outline"
          onClick={() => setDialog("blank")}
          className="h-auto flex-col gap-1 rounded-xl py-2.5 text-[11px]"
        >
          <Plus className="h-4 w-4 text-accent" /> New Note
        </Button>
        <Button
          variant="outline"
          onClick={() => setDialog("document")}
          className="h-auto flex-col gap-1 rounded-xl py-2.5 text-[11px]"
        >
          <Sparkles className="h-4 w-4 text-accent" /> From Document
        </Button>
      </div>

      {/* Search + folder */}
      <div className="space-y-2">
        <div className="relative">
          <Search className="absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={q}
            onChange={(e) => onFilterChange({ q: e.target.value })}
            placeholder="Search notes…"
            className="h-9 pl-8 text-sm"
          />
        </div>
        {folders.length > 0 && (
          <Select
            value={folder ?? "all"}
            onValueChange={(v) => onFilterChange({ folder: v === "all" ? null : v })}
          >
            <SelectTrigger className="h-8 w-full text-xs">
              <SelectValue placeholder="Folder" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All folders</SelectItem>
              {folders.map((f) => (
                <SelectItem key={f} value={f}>
                  {f}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </div>

      {/* Filter tabs */}
      <div className="grid grid-cols-4 gap-1 rounded-xl bg-muted p-1">
        {FILTER_TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => onFilterChange({ filter: t.key })}
            className={cn(
              "rounded-lg py-1 text-[11px] font-medium transition-colors",
              filter === t.key
                ? "bg-card text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* List */}
      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto pr-1">
        {notes.isLoading ? (
          Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-24 w-full rounded-xl" />
          ))
        ) : rows.length === 0 ? (
          <div className="flex flex-col items-center gap-2 px-2 py-10 text-center">
            <Archive className="h-6 w-6 text-muted-foreground/50" />
            <p className="text-xs text-muted-foreground">
              {filter === "archived" ? "Nothing archived." : "No notes match."}
            </p>
          </div>
        ) : (
          rows.map(renderNote)
        )}
      </div>

      <NewNoteDialog
        open={dialog !== null}
        mode={dialog ?? "blank"}
        folders={folders}
        onClose={() => setDialog(null)}
        onCreated={(id) => {
          setDialog(null);
          invalidate();
          onSelect(id);
        }}
      />

      <AlertDialog open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="font-display">Delete this note?</AlertDialogTitle>
            <AlertDialogDescription>
              "{deleteTarget?.title}" will be permanently deleted. This can't be undone — archive
              it instead if you might need it later.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => deleteTarget && deleteNote.mutate(deleteTarget.id)}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function NoteRowMenu({
  note,
  onPatch,
  onDuplicate,
  onDelete,
}: {
  note: NoteListRow;
  onPatch: (patch: Partial<NoteListRow>) => void;
  onDuplicate: () => void;
  onDelete: () => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          aria-label="Note actions"
          onClick={(e) => e.stopPropagation()}
          className="rounded p-0.5 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 hover:text-foreground focus-visible:opacity-100 data-[state=open]:opacity-100"
        >
          <MoreHorizontal className="h-4 w-4" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
        <DropdownMenuItem onClick={() => onPatch({ is_pinned: !note.is_pinned })}>
          <Pin className="mr-2 h-4 w-4" /> {note.is_pinned ? "Unpin" : "Pin"}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => onPatch({ is_favorite: !note.is_favorite })}>
          <Star className="mr-2 h-4 w-4" /> {note.is_favorite ? "Unfavorite" : "Favorite"}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={onDuplicate}>
          <Copy className="mr-2 h-4 w-4" /> Duplicate
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        {note.is_archived ? (
          <DropdownMenuItem onClick={() => onPatch({ is_archived: false })}>
            <ArchiveRestore className="mr-2 h-4 w-4" /> Restore
          </DropdownMenuItem>
        ) : (
          <DropdownMenuItem onClick={() => onPatch({ is_archived: true })}>
            <Archive className="mr-2 h-4 w-4" /> Archive
          </DropdownMenuItem>
        )}
        <DropdownMenuItem
          onClick={onDelete}
          className="text-destructive focus:text-destructive"
        >
          <Trash2 className="mr-2 h-4 w-4" /> Delete
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
