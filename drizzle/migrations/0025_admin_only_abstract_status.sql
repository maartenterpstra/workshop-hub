DROP POLICY IF EXISTS "SOC and admins update others abstracts" ON public.abstracts;
CREATE POLICY "Admins update abstracts" ON public.abstracts FOR UPDATE TO authenticated
USING (private.has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (private.has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "SOC update others abstracts" ON public.abstracts FOR UPDATE TO authenticated
USING (private.has_role(auth.uid(), 'soc'::app_role) AND submitted_by <> auth.uid())
WITH CHECK (private.has_role(auth.uid(), 'soc'::app_role) AND submitted_by <> auth.uid());

CREATE OR REPLACE FUNCTION private.guard_abstract_status()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.status IS NOT DISTINCT FROM OLD.status THEN RETURN NEW; END IF;
  IF coalesce(auth.role(), '') = 'service_role' OR auth.uid() IS NULL AND current_user IN ('postgres','supabase_admin') THEN RETURN NEW; END IF;
  IF private.has_role(auth.uid(), 'admin'::app_role) THEN RETURN NEW; END IF;
  IF OLD.submitted_by = auth.uid()
     AND OLD.status::text IN ('submitted','withdrawn') AND NEW.status::text IN ('submitted','withdrawn') THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'Only admins can change the status of an abstract';
END $$;
DROP TRIGGER IF EXISTS trg_guard_abstract_status ON public.abstracts;
CREATE TRIGGER trg_guard_abstract_status BEFORE UPDATE ON public.abstracts
FOR EACH ROW EXECUTE FUNCTION private.guard_abstract_status();

DROP POLICY IF EXISTS "SOC and admins manage decisions" ON public.abstract_decisions;
CREATE POLICY "SOC and admins read decisions" ON public.abstract_decisions FOR SELECT TO authenticated
USING (private.has_role(auth.uid(), 'soc'::app_role) OR private.has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Admins insert decisions" ON public.abstract_decisions FOR INSERT TO authenticated
WITH CHECK (private.has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Admins update decisions" ON public.abstract_decisions FOR UPDATE TO authenticated
USING (private.has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (private.has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Admins delete decisions" ON public.abstract_decisions FOR DELETE TO authenticated
USING (private.has_role(auth.uid(), 'admin'::app_role));