-- AI Notes Workspace: notes, per-note AI usage history, public share RPC, editor image bucket.

-- Notes. Content is Tiptap JSON; content_text is a plain-text mirror for search, AI prompts,
-- and word counts. Linked document is optional and survives document deletion (SET NULL).
CREATE TABLE public.notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  document_id uuid REFERENCES public.documents(id) ON DELETE SET NULL,
  title text NOT NULL DEFAULT 'Untitled note',
  folder text,
  subject text,
  tags text[] NOT NULL DEFAULT '{}',
  content jsonb,
  content_text text NOT NULL DEFAULT '',
  word_count integer NOT NULL DEFAULT 0,
  is_pinned boolean NOT NULL DEFAULT false,
  is_favorite boolean NOT NULL DEFAULT false,
  is_archived boolean NOT NULL DEFAULT false,
  share_token text UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  last_edited_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.notes TO authenticated;
GRANT ALL ON public.notes TO service_role;
ALTER TABLE public.notes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "users manage own notes" ON public.notes FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE INDEX notes_user_idx ON public.notes(user_id, is_archived, is_pinned DESC, last_edited_at DESC);
CREATE INDEX notes_document_idx ON public.notes(document_id);

-- Per-note AI action log. Separate table because autosave rewrites the note row constantly.
CREATE TABLE public.note_ai_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  note_id uuid NOT NULL REFERENCES public.notes(id) ON DELETE CASCADE,
  action text NOT NULL,
  meta jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, DELETE ON public.note_ai_history TO authenticated;
GRANT ALL ON public.note_ai_history TO service_role;
ALTER TABLE public.note_ai_history ENABLE ROW LEVEL SECURITY;
CREATE POLICY "users manage own note ai history" ON public.note_ai_history FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE INDEX note_ai_history_note_idx ON public.note_ai_history(note_id, created_at DESC);

-- Read-only public access to a shared note, by unguessable token only.
-- No anon table policy: this RPC is the single door.
CREATE OR REPLACE FUNCTION public.get_shared_note(p_token text)
RETURNS TABLE(title text, content jsonb, content_text text, word_count integer,
              subject text, tags text[], updated_at timestamptz)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT n.title, n.content, n.content_text, n.word_count, n.subject, n.tags, n.updated_at
  FROM public.notes n
  WHERE n.share_token = p_token AND n.is_archived = false;
$$;
REVOKE EXECUTE ON FUNCTION public.get_shared_note(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_shared_note(text) TO anon, authenticated;

-- Public bucket for images embedded in notes (public read via URL keeps stored
-- <img src> stable and makes shared notes render for anonymous viewers).
INSERT INTO storage.buckets (id, name, public)
VALUES ('note-images', 'note-images', true)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "note images upload own folder" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'note-images' AND auth.uid()::text = (storage.foldername(name))[1]);
CREATE POLICY "note images delete own folder" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'note-images' AND auth.uid()::text = (storage.foldername(name))[1]);
