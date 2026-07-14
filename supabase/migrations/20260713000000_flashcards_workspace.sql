-- Flashcards Workspace: per-review history, notes, deck/card metadata, gamification.

-- Per-review log. Powers accuracy, study time, avg response, and progress charts.
-- Cards and decks are kept even if reviews accumulate; deleting a card removes its reviews.
CREATE TABLE public.card_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  card_id uuid NOT NULL REFERENCES public.flashcards(id) ON DELETE CASCADE,
  deck_id uuid NOT NULL REFERENCES public.flashcard_decks(id) ON DELETE CASCADE,
  grade smallint NOT NULL,          -- SM-2 quality actually applied (1/3/4/5)
  response_ms integer,              -- time from reveal to rating, when measured
  mode text NOT NULL DEFAULT 'spaced',
  reviewed_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.card_reviews TO authenticated;
GRANT ALL ON public.card_reviews TO service_role;
ALTER TABLE public.card_reviews ENABLE ROW LEVEL SECURITY;
CREATE POLICY "users manage own reviews" ON public.card_reviews FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE INDEX card_reviews_user_idx ON public.card_reviews(user_id, reviewed_at DESC);
CREATE INDEX card_reviews_deck_idx ON public.card_reviews(deck_id);

-- Notes saved from a card via the "Save to Notes" quick action.
CREATE TABLE public.card_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  card_id uuid NOT NULL REFERENCES public.flashcards(id) ON DELETE CASCADE,
  deck_id uuid NOT NULL REFERENCES public.flashcard_decks(id) ON DELETE CASCADE,
  content text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.card_notes TO authenticated;
GRANT ALL ON public.card_notes TO service_role;
ALTER TABLE public.card_notes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "users manage own card notes" ON public.card_notes FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE INDEX card_notes_card_idx ON public.card_notes(card_id, created_at DESC);

-- Deck metadata for favorites, subject filtering, and "recently studied".
ALTER TABLE public.flashcard_decks
  ADD COLUMN IF NOT EXISTS is_favorite boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS subject text,
  ADD COLUMN IF NOT EXISTS last_studied_at timestamptz;

-- Per-card bookmark for the player's bookmark control.
ALTER TABLE public.flashcards
  ADD COLUMN IF NOT EXISTS is_bookmarked boolean NOT NULL DEFAULT false;

-- Gamification counters on the profile.
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS xp integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS coins integer NOT NULL DEFAULT 0;

-- Atomically credit XP and coins to the caller. Returns the new totals.
CREATE OR REPLACE FUNCTION public.add_study_rewards(p_xp integer, p_coins integer)
RETURNS TABLE(xp integer, coins integer)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  UPDATE public.profiles
  SET xp = profiles.xp + GREATEST(p_xp, 0),
      coins = profiles.coins + GREATEST(p_coins, 0)
  WHERE id = auth.uid()
  RETURNING profiles.xp, profiles.coins;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.add_study_rewards(integer, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.add_study_rewards(integer, integer) TO authenticated;
