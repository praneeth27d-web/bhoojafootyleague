CREATE TABLE public.clubs (
 slug text PRIMARY KEY,
 name text NOT NULL,
 short text NOT NULL,
 first_season integer NOT NULL DEFAULT 3,
 crest_path text,
 created_at timestamptz NOT NULL DEFAULT now(),
 CONSTRAINT club_slug_format CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
 CONSTRAINT club_name_length CHECK (length(trim(name)) BETWEEN 2 AND 60),
 CONSTRAINT club_short_length CHECK (short ~ '^[A-Z0-9]{2,5}$')
);
GRANT SELECT ON public.clubs TO anon, authenticated;
GRANT INSERT ON public.clubs TO authenticated;
GRANT ALL ON public.clubs TO service_role;
ALTER TABLE public.clubs ENABLE ROW LEVEL SECURITY;
CREATE POLICY clubs_public_read ON public.clubs FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY clubs_admin_insert ON public.clubs FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = (select auth.uid()) AND role = 'admin'));
CREATE UNIQUE INDEX clubs_name_unique ON public.clubs (lower(trim(name)));
INSERT INTO public.clubs (slug,name,short,first_season) VALUES
 ('ac-milan','Manchester City','MCI',1), ('real-madrid','Real Madrid','RMA',1), ('juventus','Juventus','JUV',1), ('chelsea','Chelsea','CHE',1), ('arsenal','Arsenal','ARS',1);
CREATE FUNCTION public.validate_new_club() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
 IF NEW.first_season < 3 THEN RAISE EXCEPTION 'New clubs may only join from Season 3 onwards'; END IF;
 IF NOT EXISTS (SELECT 1 FROM public.seasons WHERE number=NEW.first_season) THEN RAISE EXCEPTION 'Choose an existing season'; END IF;
 NEW.name := trim(NEW.name); NEW.short := upper(trim(NEW.short));
 RETURN NEW;
END $$;
CREATE TRIGGER validate_new_club BEFORE INSERT ON public.clubs FOR EACH ROW EXECUTE FUNCTION public.validate_new_club();
CREATE FUNCTION public.club_eligible(p_slug text, p_season integer) RETURNS boolean LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public AS $$ SELECT EXISTS (SELECT 1 FROM public.clubs WHERE slug=p_slug AND first_season<=p_season) $$;
GRANT EXECUTE ON FUNCTION public.club_eligible(text,integer) TO anon,authenticated,service_role;
CREATE FUNCTION public.validate_club_season() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
 IF TG_TABLE_NAME='matches' THEN
  IF NOT public.club_eligible(NEW.home_slug,NEW.season) OR NOT public.club_eligible(NEW.away_slug,NEW.season) THEN RAISE EXCEPTION 'Club is not eligible for this season'; END IF;
 ELSIF TG_TABLE_NAME='season_rosters' THEN
  IF NOT public.club_eligible(NEW.team_slug,NEW.season) THEN RAISE EXCEPTION 'Club is not eligible for this season'; END IF;
 ELSE
  IF NOT public.club_eligible(NEW.to_slug,NEW.season) OR (NEW.from_slug IS NOT NULL AND NOT public.club_eligible(NEW.from_slug,NEW.season)) THEN RAISE EXCEPTION 'Club is not eligible for this season'; END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER validate_match_club_season BEFORE INSERT OR UPDATE OF season,home_slug,away_slug ON public.matches FOR EACH ROW EXECUTE FUNCTION public.validate_club_season();
CREATE TRIGGER validate_roster_club_season BEFORE INSERT OR UPDATE OF season,team_slug ON public.season_rosters FOR EACH ROW EXECUTE FUNCTION public.validate_club_season();
CREATE TRIGGER validate_transfer_club_season BEFORE INSERT OR UPDATE OF season,from_slug,to_slug ON public.transfers FOR EACH ROW EXECUTE FUNCTION public.validate_club_season();
ALTER TABLE public.players ADD COLUMN introduced_season integer NOT NULL DEFAULT 1;
CREATE FUNCTION public.validate_player_club_season() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$ BEGIN IF NOT public.club_eligible(NEW.team_slug,NEW.introduced_season) AND TG_OP='INSERT' THEN RAISE EXCEPTION 'Club is not eligible for this player season'; END IF; RETURN NEW; END $$;
CREATE TRIGGER validate_player_club_season BEFORE INSERT ON public.players FOR EACH ROW EXECUTE FUNCTION public.validate_player_club_season();
DO $$ DECLARE fn regprocedure; definition text; BEGIN
 FOR fn IN SELECT oid::regprocedure FROM pg_proc WHERE pronamespace='public'::regnamespace AND proname IN ('record_transfer_deal','record_loan') LOOP
  definition:=pg_get_functiondef(fn);
  definition:=replace(definition, 'p_to_slug NOT IN (''ac-milan'',''real-madrid'',''juventus'',''chelsea'',''arsenal'')', 'NOT public.club_eligible(p_to_slug,p_season)');
  EXECUTE definition;
 END LOOP;
END $$;
CREATE POLICY club_crests_read ON storage.objects FOR SELECT TO anon,authenticated USING (bucket_id='club-crests');
CREATE POLICY club_crests_admin_insert ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id='club-crests' AND EXISTS (SELECT 1 FROM public.user_roles WHERE user_id=(select auth.uid()) AND role='admin'));
CREATE POLICY club_crests_admin_delete ON storage.objects FOR DELETE TO authenticated USING (bucket_id='club-crests' AND EXISTS (SELECT 1 FROM public.user_roles WHERE user_id=(select auth.uid()) AND role='admin'));