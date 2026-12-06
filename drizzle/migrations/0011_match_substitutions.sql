CREATE TABLE public.match_substitutions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id uuid NOT NULL REFERENCES public.matches(id) ON DELETE CASCADE,
  player_out_id uuid NOT NULL REFERENCES public.players(id) ON DELETE CASCADE,
  player_in_id uuid NOT NULL REFERENCES public.players(id) ON DELETE CASCADE,
  side text NOT NULL CHECK (side IN ('home','away')),
  minute integer,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX match_substitutions_match_idx ON public.match_substitutions(match_id);
GRANT SELECT ON public.match_substitutions TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.match_substitutions TO authenticated;
GRANT ALL ON public.match_substitutions TO service_role;
ALTER TABLE public.match_substitutions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "subs public read" ON public.match_substitutions FOR SELECT TO public USING (true);
CREATE POLICY "subs admin write" ON public.match_substitutions FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = auth.uid() AND r.role = 'admin'::public.app_role))
  WITH CHECK (EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = auth.uid() AND r.role = 'admin'::public.app_role));
ALTER PUBLICATION supabase_realtime ADD TABLE public.match_substitutions;