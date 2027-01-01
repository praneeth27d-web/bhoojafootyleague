ALTER TABLE public.match_lineups ADD COLUMN saves integer DEFAULT NULL;
CREATE TABLE public.match_saves (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 match_id uuid NOT NULL REFERENCES public.matches(id) ON DELETE CASCADE,
 player_id uuid NOT NULL REFERENCES public.players(id) ON DELETE CASCADE,
 minute integer,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX match_saves_match_id_idx ON public.match_saves(match_id, created_at, id);
CREATE INDEX match_saves_player_id_idx ON public.match_saves(player_id);
GRANT SELECT ON public.match_saves TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.match_saves TO authenticated;
GRANT ALL ON public.match_saves TO service_role;
ALTER TABLE public.match_saves ENABLE ROW LEVEL SECURITY;
CREATE POLICY saves_public_read ON public.match_saves FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY saves_admin_insert ON public.match_saves FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM public.user_roles WHERE user_id=(SELECT auth.uid()) AND role='admin'));
CREATE POLICY saves_admin_update ON public.match_saves FOR UPDATE TO authenticated USING (EXISTS (SELECT 1 FROM public.user_roles WHERE user_id=(SELECT auth.uid()) AND role='admin')) WITH CHECK (EXISTS (SELECT 1 FROM public.user_roles WHERE user_id=(SELECT auth.uid()) AND role='admin'));
CREATE POLICY saves_admin_delete ON public.match_saves FOR DELETE TO authenticated USING (EXISTS (SELECT 1 FROM public.user_roles WHERE user_id=(SELECT auth.uid()) AND role='admin'));
CREATE FUNCTION public.validate_match_save() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.matches WHERE id=NEW.match_id AND season>=3) THEN RAISE EXCEPTION 'Saves are available from Season 3'; END IF;
 IF NEW.minute IS NOT NULL AND NEW.minute<1 THEN RAISE EXCEPTION 'Enter a positive match minute'; END IF;
 PERFORM 1 FROM public.match_lineups WHERE match_id=NEW.match_id AND player_id=NEW.player_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Choose a player from this match lineup'; END IF;
 IF TG_OP='UPDATE' AND (NEW.match_id<>OLD.match_id OR NEW.player_id<>OLD.player_id) THEN RAISE EXCEPTION 'Remove and re-enter a save to change its player'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER validate_match_save BEFORE INSERT OR UPDATE ON public.match_saves FOR EACH ROW EXECUTE FUNCTION public.validate_match_save();
CREATE FUNCTION public.sync_match_saves() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
DECLARE m uuid; p uuid;
BEGIN
 IF TG_OP='DELETE' THEN m:=OLD.match_id; p:=OLD.player_id; ELSE m:=NEW.match_id; p:=NEW.player_id; END IF;
 PERFORM 1 FROM public.match_lineups WHERE match_id=m AND player_id=p FOR UPDATE;
 UPDATE public.match_lineups SET saves=(SELECT count(*) FROM public.match_saves WHERE match_id=m AND player_id=p) WHERE match_id=m AND player_id=p;
 RETURN NULL;
END $$;
CREATE TRIGGER sync_match_saves AFTER INSERT OR UPDATE OR DELETE ON public.match_saves FOR EACH ROW EXECUTE FUNCTION public.sync_match_saves();
ALTER TABLE public.match_penalty_events DROP CONSTRAINT match_penalty_events_event_type_check;
ALTER TABLE public.match_penalty_events ADD CONSTRAINT match_penalty_events_event_type_check CHECK (event_type IN ('earned','missed','saved','conceded'));