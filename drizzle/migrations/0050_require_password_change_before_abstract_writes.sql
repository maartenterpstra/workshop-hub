CREATE OR REPLACE FUNCTION private.guard_password_changed() RETURNS trigger
 LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT private.password_ok(auth.uid()) THEN
    RAISE EXCEPTION 'Set a new password before making changes' USING ERRCODE = '42501';
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER aa_guard_password_changed BEFORE INSERT OR UPDATE OR DELETE ON public.abstracts
  FOR EACH ROW EXECUTE FUNCTION private.guard_password_changed();
CREATE TRIGGER aa_guard_password_changed BEFORE INSERT OR UPDATE OR DELETE ON public.abstract_authors
  FOR EACH ROW EXECUTE FUNCTION private.guard_password_changed();
CREATE TRIGGER aa_guard_password_changed BEFORE INSERT OR UPDATE OR DELETE ON public.abstract_disclosures
  FOR EACH ROW EXECUTE FUNCTION private.guard_password_changed();
CREATE TRIGGER aa_guard_password_changed BEFORE INSERT OR UPDATE OR DELETE ON public.abstract_decision_responses
  FOR EACH ROW EXECUTE FUNCTION private.guard_password_changed();

CREATE POLICY "Password must be set before creating abstracts" ON public.abstracts
  AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK ((select private.password_ok((select auth.uid()))));
CREATE POLICY "Password must be set before editing abstracts" ON public.abstracts
  AS RESTRICTIVE FOR UPDATE TO authenticated
  USING ((select private.password_ok((select auth.uid()))))
  WITH CHECK ((select private.password_ok((select auth.uid()))));

CREATE POLICY "Password must be set before adding authors" ON public.abstract_authors
  AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK ((select private.password_ok((select auth.uid()))));
CREATE POLICY "Password must be set before editing authors" ON public.abstract_authors
  AS RESTRICTIVE FOR UPDATE TO authenticated
  USING ((select private.password_ok((select auth.uid()))))
  WITH CHECK ((select private.password_ok((select auth.uid()))));
CREATE POLICY "Password must be set before removing authors" ON public.abstract_authors
  AS RESTRICTIVE FOR DELETE TO authenticated
  USING ((select private.password_ok((select auth.uid()))));

CREATE POLICY "Password must be set before adding disclosures" ON public.abstract_disclosures
  AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK ((select private.password_ok((select auth.uid()))));
CREATE POLICY "Password must be set before editing disclosures" ON public.abstract_disclosures
  AS RESTRICTIVE FOR UPDATE TO authenticated
  USING ((select private.password_ok((select auth.uid()))))
  WITH CHECK ((select private.password_ok((select auth.uid()))));

CREATE POLICY "Password must be set before uploading abstract files" ON storage.objects
  AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (bucket_id <> 'abstracts' OR (select private.password_ok((select auth.uid()))));
CREATE POLICY "Password must be set before replacing abstract files" ON storage.objects
  AS RESTRICTIVE FOR UPDATE TO authenticated
  USING (bucket_id <> 'abstracts' OR (select private.password_ok((select auth.uid()))))
  WITH CHECK (bucket_id <> 'abstracts' OR (select private.password_ok((select auth.uid()))));
CREATE POLICY "Password must be set before deleting abstract files" ON storage.objects
  AS RESTRICTIVE FOR DELETE TO authenticated
  USING (bucket_id <> 'abstracts' OR (select private.password_ok((select auth.uid()))));