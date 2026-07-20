-- In-app notifications for the top-nav bell. Rows are written by triggers on
-- study activity (uploads, quiz generation/completion, deck creation) so the
-- feed reflects real events without any client-side bookkeeping.

CREATE TABLE public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  type text NOT NULL DEFAULT 'system',
  title text NOT NULL,
  body text NOT NULL DEFAULT '',
  link text,
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.notifications TO authenticated;
GRANT ALL ON public.notifications TO service_role;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "users manage own notifications" ON public.notifications FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE INDEX notifications_user_idx ON public.notifications(user_id, created_at DESC);
CREATE INDEX notifications_unread_idx ON public.notifications(user_id) WHERE NOT is_read;

-- Realtime: the bell updates live when a trigger inserts a row.
ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;

-- Shared helper so triggers stay one-liners.
CREATE OR REPLACE FUNCTION public.push_notification(
  p_user uuid, p_type text, p_title text, p_body text, p_link text
) RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  INSERT INTO public.notifications (user_id, type, title, body, link)
  VALUES (p_user, p_type, p_title, p_body, p_link);
$$;

-- Document uploaded → ready to study.
CREATE OR REPLACE FUNCTION public.notify_document_uploaded() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM public.push_notification(
    NEW.user_id, 'document',
    'Document ready',
    NEW.title || ' was uploaded and its text extracted. Chat, summarize, or quiz it.',
    '/documents/' || NEW.id);
  RETURN NEW;
END;
$$;
CREATE TRIGGER trg_notify_document_uploaded
  AFTER INSERT ON public.documents
  FOR EACH ROW EXECUTE FUNCTION public.notify_document_uploaded();

-- Quiz generated.
CREATE OR REPLACE FUNCTION public.notify_quiz_created() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM public.push_notification(
    NEW.user_id, 'quiz',
    'Quiz generated',
    '"' || NEW.title || '" is ready with ' ||
      COALESCE(jsonb_array_length(NEW.questions), 0)::text || ' questions.',
    '/quizzes/' || NEW.id);
  RETURN NEW;
END;
$$;
CREATE TRIGGER trg_notify_quiz_created
  AFTER INSERT ON public.quizzes
  FOR EACH ROW EXECUTE FUNCTION public.notify_quiz_created();

-- Quiz attempt finished → score summary.
CREATE OR REPLACE FUNCTION public.notify_quiz_attempt() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM public.push_notification(
    NEW.user_id, 'trophy',
    'Quiz completed',
    'You scored ' || NEW.correct::text || '/' || NEW.total::text ||
      ' (' || round(NEW.accuracy)::text || '% accuracy) and earned ' ||
      NEW.xp_earned::text || ' XP.',
    '/quizzes/' || NEW.quiz_id);
  RETURN NEW;
END;
$$;
CREATE TRIGGER trg_notify_quiz_attempt
  AFTER INSERT ON public.quiz_attempts
  FOR EACH ROW EXECUTE FUNCTION public.notify_quiz_attempt();

-- Flashcard deck created.
CREATE OR REPLACE FUNCTION public.notify_deck_created() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM public.push_notification(
    NEW.user_id, 'flashcards',
    'Deck created',
    '"' || NEW.title || '" is ready. Add cards or start a review session.',
    '/flashcards?deck=' || NEW.id);
  RETURN NEW;
END;
$$;
CREATE TRIGGER trg_notify_deck_created
  AFTER INSERT ON public.flashcard_decks
  FOR EACH ROW EXECUTE FUNCTION public.notify_deck_created();
