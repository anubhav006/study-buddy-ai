-- Spaced-repetition (SM-2) scheduling for flashcards.
ALTER TABLE public.flashcards
  ADD COLUMN IF NOT EXISTS interval integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS ease_factor real NOT NULL DEFAULT 2.5,
  ADD COLUMN IF NOT EXISTS repetitions integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS due_date date NOT NULL DEFAULT CURRENT_DATE;

-- Fast lookup of cards that are due for review in a deck.
CREATE INDEX IF NOT EXISTS flashcards_due_idx ON public.flashcards(deck_id, due_date);

-- Atomically update the caller's study streak. Returns the current streak.
-- Increments when the last active day was yesterday, resets to 1 after a gap,
-- and is a no-op when already recorded today.
CREATE OR REPLACE FUNCTION public.record_study_activity()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  last date;
  streak integer;
BEGIN
  SELECT last_active_date, study_streak INTO last, streak
  FROM public.profiles WHERE id = auth.uid();

  IF NOT FOUND THEN
    RETURN 0;
  END IF;

  IF last = CURRENT_DATE THEN
    RETURN streak; -- already counted today
  ELSIF last = CURRENT_DATE - 1 THEN
    streak := streak + 1;
  ELSE
    streak := 1; -- first activity or streak broken
  END IF;

  UPDATE public.profiles
  SET study_streak = streak, last_active_date = CURRENT_DATE
  WHERE id = auth.uid();

  RETURN streak;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.record_study_activity() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_study_activity() TO authenticated;
