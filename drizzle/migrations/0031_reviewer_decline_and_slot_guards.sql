CREATE OR REPLACE FUNCTION private.guard_reviewer_not_author()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
BEGIN
  IF TG_OP = 'UPDATE' AND (NEW.abstract_id IS DISTINCT FROM OLD.abstract_id OR NEW.reviewer_id IS DISTINCT FROM OLD.reviewer_id)
     AND NOT private.has_role(auth.uid(), 'admin'::app_role) AND auth.uid() IS NOT NULL THEN
    RAISE EXCEPTION 'Assignments cannot be moved to another abstract or reviewer';
  END IF;
  IF private.is_reviewer_author(NEW.abstract_id, NEW.reviewer_id) THEN
    RAISE EXCEPTION 'Reviewer is an author of this abstract';
  END IF;
  RETURN NEW;
END $function$;

DROP POLICY IF EXISTS "Reviewers read own drafts" ON public.review_drafts;
CREATE POLICY "Reviewers read own drafts" ON public.review_drafts FOR SELECT TO authenticated
USING (reviewer_id = (select auth.uid()) AND EXISTS (SELECT 1 FROM public.review_assignments ra WHERE ra.id = assignment_id AND ra.reviewer_id = (select auth.uid()) AND ra.status <> 'declined_coi'));
DROP POLICY IF EXISTS "Reviewers update own drafts" ON public.review_drafts;
CREATE POLICY "Reviewers update own drafts" ON public.review_drafts FOR UPDATE TO authenticated
USING (reviewer_id = (select auth.uid()) AND EXISTS (SELECT 1 FROM public.review_assignments ra WHERE ra.id = assignment_id AND ra.reviewer_id = (select auth.uid()) AND ra.status <> 'declined_coi'))
WITH CHECK (reviewer_id = (select auth.uid()) AND EXISTS (SELECT 1 FROM public.review_assignments ra WHERE ra.id = assignment_id AND ra.reviewer_id = (select auth.uid()) AND ra.status <> 'declined_coi'));
DROP POLICY IF EXISTS "Reviewers insert own drafts" ON public.review_drafts;
CREATE POLICY "Reviewers insert own drafts" ON public.review_drafts FOR INSERT TO authenticated
WITH CHECK (reviewer_id = (select auth.uid()) AND EXISTS (SELECT 1 FROM public.review_assignments ra WHERE ra.id = assignment_id AND ra.reviewer_id = (select auth.uid()) AND ra.status <> 'declined_coi'));

DROP POLICY IF EXISTS "Reviewers read own notes" ON public.reviewer_notes;
CREATE POLICY "Reviewers read own notes" ON public.reviewer_notes FOR SELECT TO authenticated
USING (reviewer_id = auth.uid() AND EXISTS (SELECT 1 FROM public.review_assignments ra WHERE ra.id = assignment_id AND ra.reviewer_id = auth.uid() AND ra.status <> 'declined_coi'));
DROP POLICY IF EXISTS "Reviewers update own notes" ON public.reviewer_notes;
CREATE POLICY "Reviewers update own notes" ON public.reviewer_notes FOR UPDATE TO authenticated
USING (reviewer_id = auth.uid() AND EXISTS (SELECT 1 FROM public.review_assignments ra WHERE ra.id = assignment_id AND ra.reviewer_id = auth.uid() AND ra.status <> 'declined_coi'))
WITH CHECK (reviewer_id = auth.uid() AND EXISTS (SELECT 1 FROM public.review_assignments ra WHERE ra.id = assignment_id AND ra.reviewer_id = auth.uid() AND ra.status <> 'declined_coi'));

DROP POLICY IF EXISTS "SOC and admins insert schedule" ON public.schedule_slots;
CREATE POLICY "SOC and admins insert schedule" ON public.schedule_slots FOR INSERT TO authenticated
WITH CHECK ((private.has_role(auth.uid(), 'soc'::app_role) OR private.has_role(auth.uid(), 'admin'::app_role)) AND NOT private.is_own_abstract(abstract_id, auth.uid())
  AND EXISTS (SELECT 1 FROM public.abstract_decisions d WHERE d.abstract_id = schedule_slots.abstract_id AND d.decision = 'oral' AND d.confirmed_at IS NOT NULL));
DROP POLICY IF EXISTS "SOC and admins update schedule" ON public.schedule_slots;
CREATE POLICY "SOC and admins update schedule" ON public.schedule_slots FOR UPDATE TO authenticated
USING ((private.has_role(auth.uid(), 'soc'::app_role) OR private.has_role(auth.uid(), 'admin'::app_role)) AND NOT private.is_own_abstract(abstract_id, auth.uid()))
WITH CHECK ((private.has_role(auth.uid(), 'soc'::app_role) OR private.has_role(auth.uid(), 'admin'::app_role)) AND NOT private.is_own_abstract(abstract_id, auth.uid())
  AND EXISTS (SELECT 1 FROM public.abstract_decisions d WHERE d.abstract_id = schedule_slots.abstract_id AND d.decision = 'oral' AND d.confirmed_at IS NOT NULL));