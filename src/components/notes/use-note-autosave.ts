"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { Editor } from "@tiptap/react";
import { supabase } from "@/integrations/supabase/client";
import { countWords, tiptapToPlainText } from "@/lib/notes/markdown";

export type SaveStatus = "idle" | "saving" | "saved" | "error";

const AUTOSAVE_DELAY = 1500;

/**
 * Debounced autosave for the note editor. Persists content, its plain-text
 * mirror, word count, and title; patches react-query caches in place so the
 * list panel doesn't refetch (and flicker) on every keystroke.
 */
export function useNoteAutosave(noteId: string, editor: Editor | null, title: string) {
  const qc = useQueryClient();
  const [status, setStatus] = useState<SaveStatus>("idle");
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null);

  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dirty = useRef(false);
  // Refs so flush() always sees current values without re-subscribing.
  const editorRef = useRef(editor);
  const titleRef = useRef(title);
  editorRef.current = editor;
  titleRef.current = title;

  const save = useCallback(async () => {
    const ed = editorRef.current;
    if (!ed || ed.isDestroyed) return;
    dirty.current = false;
    setStatus("saving");

    const content = ed.getJSON();
    const contentText = tiptapToPlainText(content);
    const wordCount = countWords(contentText);
    const now = new Date().toISOString();
    const patch = {
      title: titleRef.current.trim() || "Untitled note",
      content,
      content_text: contentText,
      word_count: wordCount,
      last_edited_at: now,
      updated_at: now,
    };

    const { error } = await supabase.from("notes").update(patch).eq("id", noteId);
    if (error) {
      setStatus("error");
      return;
    }

    setStatus("saved");
    setLastSavedAt(new Date());
    qc.setQueryData(["note", noteId], (prev: unknown) =>
      prev ? { ...(prev as object), ...patch } : prev,
    );
    qc.setQueryData(["notes"], (prev: unknown) => {
      if (!Array.isArray(prev)) return prev;
      return prev.map((n: { id: string }) => (n.id === noteId ? { ...n, ...patch } : n));
    });
  }, [noteId, qc]);

  const schedule = useCallback(() => {
    dirty.current = true;
    setStatus("saving");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void save(), AUTOSAVE_DELAY);
  }, [save]);

  /** Save immediately (used before AI actions that read content_text server-side). */
  const flush = useCallback(async () => {
    if (timer.current) clearTimeout(timer.current);
    if (dirty.current) await save();
  }, [save]);

  useEffect(() => {
    if (!editor) return;
    editor.on("update", schedule);
    return () => {
      editor.off("update", schedule);
    };
  }, [editor, schedule]);

  // Title edits also autosave.
  const firstTitle = useRef(true);
  useEffect(() => {
    if (firstTitle.current) {
      firstTitle.current = false;
      return;
    }
    schedule();
  }, [title, schedule]);

  // Flush pending edits on unmount / tab close.
  useEffect(() => {
    const onBeforeUnload = () => {
      if (dirty.current) void save();
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload);
      if (timer.current) clearTimeout(timer.current);
      if (dirty.current) void save();
    };
  }, [save]);

  return { status, lastSavedAt, flush };
}
