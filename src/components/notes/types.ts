/** Metadata row for the notes list (full content jsonb lives in the ["note", id] query). */
export type NoteListRow = {
  id: string;
  title: string;
  folder: string | null;
  subject: string | null;
  tags: string[];
  is_pinned: boolean;
  is_favorite: boolean;
  is_archived: boolean;
  share_token: string | null;
  document_id: string | null;
  word_count: number;
  content_text: string;
  created_at: string;
  last_edited_at: string;
  updated_at: string;
};

export type NotesFilter = "all" | "favorites" | "pinned" | "archived";

export const NOTES_SELECT =
  "id, title, folder, subject, tags, is_pinned, is_favorite, is_archived, share_token, document_id, word_count, content_text, created_at, last_edited_at, updated_at";
