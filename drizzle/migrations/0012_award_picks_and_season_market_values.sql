CREATE TABLE public.season_award_picks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  season integer NOT NULL,
  award text NOT NULL CHECK (award IN ('glove','wall')),
  rank integer NOT NULL CHECK (rank BETWEEN 1 AND 4),
  player_id uuid NOT NULL REFERENCES public.players(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (season, award, rank)
);
GRANT SELECT ON public.season_award_picks TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.season_award_picks TO authenticated;
GRANT ALL ON public.season_award_picks TO service_role;
ALTER TABLE public.season_award_picks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "award picks public read" ON public.season_award_picks FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "award picks admin write" ON public.season_award_picks FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = (SELECT auth.uid()) AND r.role = 'admin'))
  WITH CHECK (EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = (SELECT auth.uid()) AND r.role = 'admin'));
ALTER PUBLICATION supabase_realtime ADD TABLE public.season_award_picks;

ALTER TABLE public.season_rosters ADD COLUMN market_value text;
UPDATE public.season_rosters sr SET market_value = p.market_value FROM public.players p WHERE p.id = sr.player_id;

CREATE OR REPLACE FUNCTION public.sync_roster_market_value() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
BEGIN
  UPDATE public.season_rosters SET market_value = NEW.market_value
  WHERE player_id = NEW.id AND season = (SELECT max(season) FROM public.season_rosters WHERE player_id = NEW.id);
  RETURN NEW;
END $$;
CREATE TRIGGER zz_sync_roster_market_value AFTER INSERT OR UPDATE OF market_value ON public.players
FOR EACH ROW EXECUTE FUNCTION public.sync_roster_market_value();