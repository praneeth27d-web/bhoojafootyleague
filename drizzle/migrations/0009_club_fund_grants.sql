CREATE TABLE public.club_fund_grants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  club_slug text NOT NULL REFERENCES public.clubs(slug),
  amount_cr numeric(10,2) NOT NULL CHECK (amount_cr > 0),
  season integer NOT NULL,
  granted_on date NOT NULL DEFAULT CURRENT_DATE,
  note text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX club_fund_grants_club_idx ON public.club_fund_grants (club_slug, granted_on);
GRANT SELECT ON public.club_fund_grants TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.club_fund_grants TO authenticated;
GRANT ALL ON public.club_fund_grants TO service_role;
ALTER TABLE public.club_fund_grants ENABLE ROW LEVEL SECURITY;
CREATE POLICY grants_public_read ON public.club_fund_grants FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY grants_admin_insert ON public.club_fund_grants FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = (select auth.uid()) AND r.role = 'admin'));
CREATE POLICY grants_admin_delete ON public.club_fund_grants FOR DELETE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = (select auth.uid()) AND r.role = 'admin'));