ALTER TABLE public.matches DROP CONSTRAINT IF EXISTS matches_live_period_check;
ALTER TABLE public.matches ADD CONSTRAINT matches_live_period_check CHECK (live_period IN ('first','half_time','second','et_break','et_first','et_half_time','et_second','penalties','full_time'));
ALTER TABLE public.matches ADD COLUMN IF NOT EXISTS shootout jsonb NOT NULL DEFAULT '[]'::jsonb;