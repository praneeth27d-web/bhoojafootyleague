DROP POLICY IF EXISTS club_crests_read ON storage.objects;
CREATE POLICY club_crests_read ON storage.objects FOR SELECT TO anon, authenticated
USING (bucket_id = 'club-crests' AND (
  EXISTS (SELECT 1 FROM public.clubs c WHERE c.crest_path = storage.objects.name)
  OR EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = (SELECT auth.uid()) AND r.role = 'admin'::public.app_role)
));