"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { FileText, Loader2, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { generateNoteContentFromDocument } from "@/lib/notes-ai.functions";
import { markdownToHtml } from "@/lib/notes/markdown";
import { cn } from "@/lib/utils";

/**
 * Creates a note either blank or drafted by AI from an uploaded document.
 * For AI drafts the markdown is converted to HTML and stored via generateJSON
 * on first open of the editor — here we simply stash the HTML string in
 * content as {html} is not valid Tiptap JSON, so instead we create the note
 * empty and pass the markdown through onCreated for the editor to insert.
 */
export function NewNoteDialog({
  open,
  mode,
  folders,
  onClose,
  onCreated,
}: {
  open: boolean;
  mode: "blank" | "document";
  folders: string[];
  onClose: () => void;
  onCreated: (id: string, draftHtml?: string) => void;
}) {
  const { user } = useAuth();
  const genFn = useServerFn(generateNoteContentFromDocument);

  const [title, setTitle] = useState("");
  const [folder, setFolder] = useState("");
  const [subject, setSubject] = useState("");
  const [docId, setDocId] = useState<string | null>(null);
  const [focus, setFocus] = useState("");
  const [busy, setBusy] = useState(false);

  const documents = useQuery({
    queryKey: ["documents-picker"],
    enabled: open && mode === "document",
    queryFn: async () => {
      const { data, error } = await supabase
        .from("documents")
        .select("id, title, char_count")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

  function reset() {
    setTitle("");
    setFolder("");
    setSubject("");
    setDocId(null);
    setFocus("");
  }

  async function create() {
    if (!user) return toast.error("Not signed in");
    if (mode === "document" && !docId) return toast.error("Pick a document first");

    setBusy(true);
    try {
      let noteTitle = title.trim();
      let draftHtml: string | undefined;

      if (mode === "document" && docId) {
        const res = await genFn({ data: { documentId: docId, focus: focus.trim() || undefined } });
        noteTitle = noteTitle || res.title;
        draftHtml = markdownToHtml(res.markdown);
      }

      const { data, error } = await supabase
        .from("notes")
        .insert({
          user_id: user.id,
          title: noteTitle || "Untitled note",
          folder: folder.trim() || null,
          subject: subject.trim() || null,
          document_id: mode === "document" ? docId : null,
        })
        .select("id")
        .single();
      if (error) throw error;

      toast.success(mode === "document" ? "AI notes generated" : "Note created");
      reset();
      onCreated(data.id as string, draftHtml);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't create the note");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && !busy && onClose()}>
      <DialogContent className="rounded-[20px] sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-display">
            {mode === "document" ? "Generate Notes from Document" : "Create Note"}
          </DialogTitle>
          <DialogDescription>
            {mode === "document"
              ? "AI writes structured study notes from one of your uploaded documents."
              : "Start a fresh note. Organize it with a folder and subject if you like."}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          {mode === "document" && (
            <div className="max-h-44 space-y-1.5 overflow-y-auto rounded-xl border border-border p-2">
              {documents.isLoading ? (
                <p className="p-2 text-xs text-muted-foreground">Loading documents…</p>
              ) : (documents.data ?? []).length === 0 ? (
                <p className="p-2 text-xs text-muted-foreground">
                  No documents yet — upload one on the Documents page first.
                </p>
              ) : (
                documents.data!.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setDocId(d.id)}
                    className={cn(
                      "flex w-full items-center gap-2 rounded-lg border p-2 text-left text-sm transition-colors",
                      docId === d.id
                        ? "border-accent bg-accent/10"
                        : "border-transparent hover:bg-muted",
                    )}
                  >
                    <FileText className="h-4 w-4 shrink-0 text-accent" />
                    <span className="line-clamp-1 flex-1">{d.title}</span>
                    <span className="shrink-0 text-[10px] text-muted-foreground">
                      {Math.round((d.char_count ?? 0) / 1000)}k chars
                    </span>
                  </button>
                ))
              )}
            </div>
          )}

          {mode === "document" && (
            <Input
              placeholder="Focus on… (optional, e.g. chapter 3, definitions)"
              value={focus}
              onChange={(e) => setFocus(e.target.value)}
            />
          )}

          <Input
            placeholder={mode === "document" ? "Title (optional — AI suggests one)" : "Title"}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
          <div className="flex gap-2">
            {folders.length > 0 ? (
              <Select
                value={folder || "none"}
                onValueChange={(v) => setFolder(v === "none" ? "" : v)}
              >
                <SelectTrigger className="flex-1">
                  <SelectValue placeholder="Folder" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No folder</SelectItem>
                  {folders.map((f) => (
                    <SelectItem key={f} value={f}>
                      {f}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : (
              <Input
                placeholder="Folder (optional)"
                value={folder}
                onChange={(e) => setFolder(e.target.value)}
                className="flex-1"
              />
            )}
            <Input
              placeholder="Subject (optional)"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="flex-1"
            />
          </div>
          {folders.length > 0 && (
            <Input
              placeholder="…or type a new folder name"
              value={folders.includes(folder) ? "" : folder}
              onChange={(e) => setFolder(e.target.value)}
            />
          )}
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button onClick={create} disabled={busy || (mode === "document" && !docId)}>
            {busy ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                {mode === "document" ? "Generating…" : "Creating…"}
              </>
            ) : mode === "document" ? (
              <>
                <Sparkles className="mr-2 h-4 w-4" /> Generate Notes
              </>
            ) : (
              "Create"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
