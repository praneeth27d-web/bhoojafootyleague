CREATE TABLE public.club_season_profiles (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 club_slug text NOT NULL REFERENCES public.clubs(slug),
 season integer NOT NULL REFERENCES public.seasons(number),
 name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 2 AND 60),
 short text NOT NULL CHECK (short ~ '^[A-Z0-9]{2,5}$'),
 crest_path text,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 CONSTRAINT club_season_profiles_season_check CHECK (season >= 3),
 UNIQUE (club_slug, season)
);
CREATE INDEX club_season_profiles_season_idx ON public.club_season_profiles(season, club_slug);
GRANT SELECT ON public.club_season_profiles TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.club_season_profiles TO authenticated;
GRANT ALL ON public.club_season_profiles TO service_role;
ALTER TABLE public.club_season_profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY club_profiles_read ON public.club_season_profiles FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY club_profiles_insert ON public.club_season_profiles FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM public.user_roles WHERE user_id=(SELECT auth.uid()) AND role='admin'));
CREATE POLICY club_profiles_update ON public.club_season_profiles FOR UPDATE TO authenticated USING (EXISTS (SELECT 1 FROM public.user_roles WHERE user_id=(SELECT auth.uid()) AND role='admin')) WITH CHECK (EXISTS (SELECT 1 FROM public.user_roles WHERE user_id=(SELECT auth.uid()) AND role='admin'));
CREATE POLICY club_profiles_delete ON public.club_season_profiles FOR DELETE TO authenticated USING (EXISTS (SELECT 1 FROM public.user_roles WHERE user_id=(SELECT auth.uid()) AND role='admin'));
CREATE TRIGGER club_profiles_updated BEFORE UPDATE ON public.club_season_profiles FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();