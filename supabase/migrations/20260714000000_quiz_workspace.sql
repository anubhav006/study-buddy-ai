-- Quiz & Exam Workspace: richer quiz metadata, detailed attempts, and a safe
-- read-only leaderboard. Reuses the existing gamification RPCs
-- (add_study_rewards, record_study_activity) and the profiles xp/coins columns.

-- Quiz metadata for the generator, dashboard, and history views.
-- questions jsonb keeps its shape but now carries richer per-question data
-- (type, topic, difficulty, points, options/answer, explanation, media);
-- existing MCQ rows (question/options/correctIndex) remain valid.
ALTER TABLE public.quizzes
  ADD COLUMN IF NOT EXISTS source_type text NOT NULL DEFAULT 'document',
  ADD COLUMN IF NOT EXISTS subject text,
  ADD COLUMN IF NOT EXISTS difficulty text NOT NULL DEFAULT 'mixed',
  ADD COLUMN IF NOT EXISTS time_limit_seconds integer,
  ADD COLUMN IF NOT EXISTS is_favorite boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS config jsonb NOT NULL DEFAULT '{}'::jsonb;

CREATE INDEX IF NOT EXISTS quizzes_user_idx ON public.quizzes(user_id, created_at DESC);

-- Detailed attempt record. Powers the results dashboard, review, analytics,
-- history, and gamification. `details` holds the per-question breakdown
-- (chosen answer, correct?, time, confidence, marked/flagged, topic, difficulty).
ALTER TABLE public.quiz_attempts
  ADD COLUMN IF NOT EXISTS duration_seconds integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS accuracy real NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS correct integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS wrong integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS skipped integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS xp_earned integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS mode text NOT NULL DEFAULT 'practice',
  ADD COLUMN IF NOT EXISTS subject text,
  ADD COLUMN IF NOT EXISTS details jsonb NOT NULL DEFAULT '[]'::jsonb;

CREATE INDEX IF NOT EXISTS quiz_attempts_user_idx
  ON public.quiz_attempts(user_id, created_at DESC);

-- Safe, read-only leaderboard. Exposes only public-facing fields
-- (display name + XP + derived level), never emails or private data.
-- Level mirrors the client curve in components/quiz/gamification.ts.
CREATE OR REPLACE FUNCTION public.quiz_leaderboard(p_limit integer DEFAULT 20)
RETURNS TABLE(
  user_id uuid,
  display_name text,
  xp integer,
  level integer,
  is_me boolean
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    p.id AS user_id,
    COALESCE(NULLIF(p.display_name, ''), 'Student') AS display_name,
    p.xp,
    floor(sqrt(GREATEST(p.xp, 0) / 100.0))::int + 1 AS level,
    p.id = auth.uid() AS is_me
  FROM public.profiles p
  ORDER BY p.xp DESC, p.created_at ASC
  LIMIT GREATEST(LEAST(p_limit, 100), 1);
$$;

REVOKE EXECUTE ON FUNCTION public.quiz_leaderboard(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.quiz_leaderboard(integer) TO authenticated;

-- The caller's rank and percentile, without exposing the full table.
CREATE OR REPLACE FUNCTION public.quiz_my_rank()
RETURNS TABLE(rank integer, total integer, percentile integer)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH me AS (SELECT xp FROM public.profiles WHERE id = auth.uid()),
  agg AS (
    SELECT
      (SELECT count(*) FROM public.profiles) AS total,
      (SELECT count(*) FROM public.profiles WHERE xp > (SELECT xp FROM me)) AS ahead
  )
  SELECT
    (ahead + 1)::int AS rank,
    total::int AS total,
    CASE WHEN total > 0
      THEN round((1 - ahead::numeric / total) * 100)::int
      ELSE 0 END AS percentile
  FROM agg;
$$;

REVOKE EXECUTE ON FUNCTION public.quiz_my_rank() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.quiz_my_rank() TO authenticated;
