CREATE FUNCTION public.register_new_player_roster() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
BEGIN
 INSERT INTO public.season_rosters (season, player_id, team_slug, captain, vice_captain)
 VALUES (NEW.introduced_season, NEW.id, NEW.team_slug, NEW.captain, NEW.vice_captain)
 ON CONFLICT (season, player_id) DO NOTHING;
 RETURN NEW;
END;
$$;
CREATE TRIGGER register_new_player_roster AFTER INSERT ON public.players FOR EACH ROW EXECUTE FUNCTION public.register_new_player_roster();