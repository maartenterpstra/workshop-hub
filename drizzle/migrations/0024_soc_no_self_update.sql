DROP POLICY IF EXISTS "SOC and admins update abstracts" ON public.abstracts;
CREATE POLICY "SOC and admins update others abstracts" ON public.abstracts
FOR UPDATE TO authenticated
USING ((private.has_role(auth.uid(), 'soc'::app_role) OR private.has_role(auth.uid(), 'admin'::app_role)) AND submitted_by <> auth.uid())
WITH CHECK ((private.has_role(auth.uid(), 'soc'::app_role) OR private.has_role(auth.uid(), 'admin'::app_role)) AND submitted_by <> auth.uid());