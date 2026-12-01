CREATE OR REPLACE FUNCTION private.is_own_abstract(_abstract_id uuid, _uid uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.abstracts a WHERE a.id = _abstract_id AND a.submitted_by = _uid)
      OR EXISTS (SELECT 1 FROM public.abstract_authors au JOIN auth.users u ON u.id = _uid
                 WHERE au.abstract_id = _abstract_id AND au.email IS NOT NULL AND lower(trim(au.email)) = lower(u.email));
$$;
REVOKE EXECUTE ON FUNCTION private.is_own_abstract(uuid, uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION private.is_own_abstract(uuid, uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION private.guard_abstract_status()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.status IS NOT DISTINCT FROM OLD.status THEN RETURN NEW; END IF;
  IF coalesce(auth.role(), '') = 'service_role' OR auth.uid() IS NULL AND current_user IN ('postgres','supabase_admin') THEN RETURN NEW; END IF;
  IF OLD.submitted_by = auth.uid()
     AND OLD.status::text IN ('submitted','withdrawn') AND NEW.status::text IN ('submitted','withdrawn') THEN
    RETURN NEW;
  END IF;
  IF private.has_role(auth.uid(), 'admin'::app_role) AND NOT private.is_own_abstract(OLD.id, auth.uid()) THEN RETURN NEW; END IF;
  RAISE EXCEPTION 'Only an admin who is not an author can change the status of this abstract';
END $function$;

DROP POLICY "Admins insert decisions" ON public.abstract_decisions;
DROP POLICY "Admins update decisions" ON public.abstract_decisions;
DROP POLICY "Admins delete decisions" ON public.abstract_decisions;
CREATE POLICY "Admins insert decisions" ON public.abstract_decisions FOR INSERT TO authenticated
  WITH CHECK (private.has_role(auth.uid(), 'admin'::app_role) AND NOT private.is_own_abstract(abstract_id, auth.uid()));
CREATE POLICY "Admins update decisions" ON public.abstract_decisions FOR UPDATE TO authenticated
  USING (private.has_role(auth.uid(), 'admin'::app_role) AND NOT private.is_own_abstract(abstract_id, auth.uid()))
  WITH CHECK (private.has_role(auth.uid(), 'admin'::app_role) AND NOT private.is_own_abstract(abstract_id, auth.uid()));
CREATE POLICY "Admins delete decisions" ON public.abstract_decisions FOR DELETE TO authenticated
  USING (private.has_role(auth.uid(), 'admin'::app_role) AND NOT private.is_own_abstract(abstract_id, auth.uid()));

DROP POLICY "SOC and admins manage schedule" ON public.schedule_slots;
CREATE POLICY "SOC and admins read schedule" ON public.schedule_slots FOR SELECT TO authenticated
  USING (private.has_role(auth.uid(), 'soc'::app_role) OR private.has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "SOC and admins insert schedule" ON public.schedule_slots FOR INSERT TO authenticated
  WITH CHECK ((private.has_role(auth.uid(), 'soc'::app_role) OR private.has_role(auth.uid(), 'admin'::app_role)) AND NOT private.is_own_abstract(abstract_id, auth.uid()));
CREATE POLICY "SOC and admins update schedule" ON public.schedule_slots FOR UPDATE TO authenticated
  USING ((private.has_role(auth.uid(), 'soc'::app_role) OR private.has_role(auth.uid(), 'admin'::app_role)) AND NOT private.is_own_abstract(abstract_id, auth.uid()))
  WITH CHECK ((private.has_role(auth.uid(), 'soc'::app_role) OR private.has_role(auth.uid(), 'admin'::app_role)) AND NOT private.is_own_abstract(abstract_id, auth.uid()));
CREATE POLICY "SOC and admins delete schedule" ON public.schedule_slots FOR DELETE TO authenticated
  USING ((private.has_role(auth.uid(), 'soc'::app_role) OR private.has_role(auth.uid(), 'admin'::app_role)) AND NOT private.is_own_abstract(abstract_id, auth.uid()));