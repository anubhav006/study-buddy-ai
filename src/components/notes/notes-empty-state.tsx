"use client";

import { useState } from "react";
import { NotebookPen, Plus, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { NewNoteDialog } from "./new-note-dialog";

// Shown when the user has no notes at all.
export function NotesEmptyState({
  onCreated,
}: {
  onCreated: (id: string, draftHtml?: string) => void;
}) {
  const [dialog, setDialog] = useState<null | "blank" | "document">(null);

  return (
    <div className="mx-auto flex max-w-md flex-col items-center justify-center py-20 text-center">
      <div className="relative">
        <span className="grid h-24 w-24 place-items-center rounded-3xl bg-accent/10">
          <NotebookPen className="h-12 w-12 text-accent" />
        </span>
        <span className="animate-float absolute -top-2 -right-2 grid h-9 w-9 place-items-center rounded-full bg-card shadow-md">
          <Sparkles className="h-5 w-5 text-accent" />
        </span>
      </div>

      <h2 className="mt-6 font-display text-2xl">No Notes Yet</h2>
      <p className="mt-2 text-sm text-muted-foreground">
        Write your own notes with a rich editor, or let AI draft structured study notes from any
        uploaded document.
      </p>

      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Button size="lg" className="rounded-xl" onClick={() => setDialog("document")}>
          <Sparkles className="mr-2 h-4 w-4" /> Generate from Document
        </Button>
        <Button
          size="lg"
          variant="outline"
          className="rounded-xl"
          onClick={() => setDialog("blank")}
        >
          <Plus className="mr-2 h-4 w-4" /> Blank Note
        </Button>
      </div>

      <NewNoteDialog
        open={dialog !== null}
        mode={dialog ?? "blank"}
        folders={[]}
        onClose={() => setDialog(null)}
        onCreated={(id, draftHtml) => {
          setDialog(null);
          onCreated(id, draftHtml);
        }}
      />
    </div>
  );
}
