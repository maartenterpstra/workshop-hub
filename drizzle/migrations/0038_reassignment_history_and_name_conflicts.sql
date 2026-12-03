CREATE TABLE public.review_assignment_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  abstract_id uuid NOT NULL REFERENCES public.abstracts(id) ON DELETE CASCADE,
  old_reviewer_id uuid,
  new_reviewer_id uuid,
  reason text NOT NULL,
  changed_by uuid,
  changed_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX review_assignment_history_abstract_idx ON public.review_assignment_history (abstract_id, changed_at DESC);
GRANT SELECT ON public.review_assignment_history TO authenticated;
GRANT ALL ON public.review_assignment_history TO service_role;
ALTER TABLE public.review_assignment_history ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins and SOC read reassignment history" ON public.review_assignment_history
  FOR SELECT TO authenticated
  USING ((select private.has_role((select auth.uid()), 'admin'::app_role)) OR (select private.has_role((select auth.uid()), 'soc'::app_role)));

CREATE OR REPLACE FUNCTION private.norm_name(_n text) RETURNS text LANGUAGE sql IMMUTABLE SET search_path TO 'public' AS $$
  SELECT nullif(regexp_replace(lower(translate(trim(coalesce(_n,'')),
    'ÁÀÂÄÃÅáàâäãåÉÈÊËéèêëÍÌÎÏíìîïÓÒÔÖÕØóòôöõøÚÙÛÜúùûüÇçÑñŠšŽžÝýÿŁłĆćŃńŚśŹźŻżĘęĄąČčŘřĚěŮů',
    'AAAAAAaaaaaaEEEEeeeeIIIIiiiiOOOOOOooooooUUUUuuuuCcNnSsZzYyyLlCcNnSsZzZzEeAaCcRrEeUu')), '[^a-z]+', ' ', 'g'), '')
$$;

CREATE OR REPLACE FUNCTION private.is_reviewer_author(_abstract_id uuid, _reviewer_id uuid)
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT EXISTS (SELECT 1 FROM public.abstracts a WHERE a.id = _abstract_id AND a.submitted_by = _reviewer_id)
      OR EXISTS (SELECT 1 FROM public.abstract_authors au JOIN auth.users u ON u.id = _reviewer_id
                 WHERE au.abstract_id = _abstract_id AND au.email IS NOT NULL AND lower(trim(au.email)) = lower(u.email))
      OR EXISTS (SELECT 1 FROM public.abstract_authors au JOIN public.profiles p ON p.id = _reviewer_id
                 WHERE au.abstract_id = _abstract_id
                   AND position(' ' in trim(private.norm_name(p.full_name))) > 0
                   AND trim(private.norm_name(au.name)) = trim(private.norm_name(p.full_name)));
$$;

CREATE OR REPLACE FUNCTION private.guard_reviewer_not_author()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND (NEW.abstract_id IS DISTINCT FROM OLD.abstract_id OR NEW.reviewer_id IS DISTINCT FROM OLD.reviewer_id)
     AND NOT private.has_role(auth.uid(), 'admin'::app_role) AND auth.uid() IS NOT NULL THEN
    RAISE EXCEPTION 'Assignments cannot be moved to another abstract or reviewer';
  END IF;
  IF (TG_OP = 'INSERT' OR NEW.abstract_id IS DISTINCT FROM OLD.abstract_id OR NEW.reviewer_id IS DISTINCT FROM OLD.reviewer_id)
     AND private.is_reviewer_author(NEW.abstract_id, NEW.reviewer_id) THEN
    RAISE EXCEPTION 'Reviewer is an author of this abstract';
  END IF;
  RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.reassign_review(_assignment_id uuid, _reviewer_id uuid DEFAULT NULL::uuid)
 RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE abs_id uuid; old_id uuid; why text; pick uuid;
BEGIN
  IF NOT private.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Forbidden'; END IF;
  SELECT ra.abstract_id, ra.reviewer_id, ra.decline_reason INTO abs_id, old_id, why FROM public.review_assignments ra
  WHERE ra.id = _assignment_id AND ra.status = 'declined_coi';
  IF abs_id IS NULL THEN RAISE EXCEPTION 'Declined assignment not found'; END IF;
  IF EXISTS (SELECT 1 FROM public.review_assignment_history h WHERE h.abstract_id = abs_id AND h.old_reviewer_id = old_id AND h.new_reviewer_id IS NOT NULL) THEN
    RAISE EXCEPTION 'This declined review has already been reassigned';
  END IF;
  IF _reviewer_id IS NOT NULL THEN
    pick := _reviewer_id;
    IF NOT private.has_role(pick, 'reviewer') THEN RAISE EXCEPTION 'Not a reviewer'; END IF;
  ELSE
    pick := private.pick_replacement_reviewer(abs_id);
  END IF;
  IF pick IS NULL THEN RAISE EXCEPTION 'No available reviewer'; END IF;
  IF EXISTS (SELECT 1 FROM public.review_assignments WHERE abstract_id = abs_id AND reviewer_id = pick) THEN
    RAISE EXCEPTION 'Reviewer is already assigned to this abstract';
  END IF;
  INSERT INTO public.review_assignments (abstract_id, reviewer_id) VALUES (abs_id, pick);
  DELETE FROM public.review_assignment_history WHERE abstract_id = abs_id AND old_reviewer_id = old_id AND new_reviewer_id IS NULL;
  INSERT INTO public.review_assignment_history (abstract_id, old_reviewer_id, new_reviewer_id, reason, changed_by)
  VALUES (abs_id, old_id, pick, coalesce('Declined: ' || why, 'Declined'), auth.uid());
  RETURN pick;
END $$;

CREATE OR REPLACE FUNCTION public.decline_review(_assignment_id uuid, _reason text DEFAULT NULL::text)
 RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE abs_id uuid; r text;
BEGIN
  SELECT abstract_id INTO abs_id FROM public.review_assignments WHERE id = _assignment_id AND reviewer_id = auth.uid();
  IF abs_id IS NULL THEN RAISE EXCEPTION 'Assignment not found'; END IF;
  IF EXISTS (SELECT 1 FROM public.reviews WHERE assignment_id = _assignment_id) THEN
    RAISE EXCEPTION 'You already submitted a review for this abstract; contact the organisers';
  END IF;
  r := nullif(left(trim(coalesce(_reason,'')),500),'');
  UPDATE public.review_assignments SET status = 'declined_coi', decline_reason = r WHERE id = _assignment_id;
  INSERT INTO public.review_assignment_history (abstract_id, old_reviewer_id, new_reviewer_id, reason, changed_by)
  VALUES (abs_id, auth.uid(), NULL, coalesce('Declined: ' || r, 'Declined'), auth.uid());
END $$;

CREATE OR REPLACE FUNCTION private.swap_author_reviewers(_abstract_id uuid)
 RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE r record; pick uuid;
BEGIN
  IF EXISTS (SELECT 1 FROM public.abstracts WHERE id = _abstract_id AND reviewers_confirmed_at IS NOT NULL) THEN RETURN; END IF;
  FOR r IN SELECT ra.id, ra.reviewer_id FROM public.review_assignments ra
           WHERE ra.abstract_id = _abstract_id AND private.is_reviewer_author(_abstract_id, ra.reviewer_id)
             AND NOT EXISTS (SELECT 1 FROM public.reviews rv WHERE rv.assignment_id = ra.id)
  LOOP
    DELETE FROM public.reviewer_notes WHERE assignment_id = r.id;
    DELETE FROM public.review_drafts WHERE assignment_id = r.id;
    DELETE FROM public.review_assignments WHERE id = r.id;
    pick := private.pick_replacement_reviewer(_abstract_id);
    IF pick IS NOT NULL THEN
      INSERT INTO public.review_assignments (abstract_id, reviewer_id, status) VALUES (_abstract_id, pick, 'pending');
    END IF;
    INSERT INTO public.review_assignment_history (abstract_id, old_reviewer_id, new_reviewer_id, reason, changed_by)
    VALUES (_abstract_id, r.reviewer_id, pick, 'Reviewer is an author (automatic swap)', auth.uid());
  END LOOP;
END $$;

-- Active assignments where the reviewer is an author: must be reassigned
CREATE OR REPLACE FUNCTION public.admin_author_conflicts()
 RETURNS TABLE(assignment_id uuid, abstract_id uuid, abstract_number integer, title text, reviewer_name text, reviewer_email text, has_review boolean)
 LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF NOT private.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Forbidden'; END IF;
  RETURN QUERY
  SELECT ra.id, a.id, a.abstract_number, a.title, p.full_name, u.email::text,
         EXISTS (SELECT 1 FROM public.reviews rv WHERE rv.assignment_id = ra.id)
  FROM public.review_assignments ra JOIN public.abstracts a ON a.id = ra.abstract_id
  JOIN auth.users u ON u.id = ra.reviewer_id LEFT JOIN public.profiles p ON p.id = ra.reviewer_id
  WHERE ra.status <> 'declined_coi' AND a.status::text <> 'withdrawn'
    AND private.is_reviewer_author(a.id, ra.reviewer_id)
  ORDER BY a.abstract_number;
END $$;

CREATE OR REPLACE FUNCTION public.resolve_author_conflict(_assignment_id uuid)
 RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE abs_id uuid; old_id uuid; pick uuid;
BEGIN
  IF NOT private.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Forbidden'; END IF;
  SELECT abstract_id, reviewer_id INTO abs_id, old_id FROM public.review_assignments
   WHERE id = _assignment_id AND status <> 'declined_coi';
  IF abs_id IS NULL OR NOT private.is_reviewer_author(abs_id, old_id) THEN RAISE EXCEPTION 'No author conflict on this assignment'; END IF;
  IF EXISTS (SELECT 1 FROM public.reviews WHERE assignment_id = _assignment_id) THEN
    RAISE EXCEPTION 'This reviewer already submitted a review; remove it manually';
  END IF;
  UPDATE public.review_assignments SET status = 'declined_coi', decline_reason = 'Reviewer is an author of this abstract' WHERE id = _assignment_id;
  DELETE FROM public.review_drafts WHERE assignment_id = _assignment_id;
  pick := private.pick_replacement_reviewer(abs_id);
  IF pick IS NULL THEN RAISE EXCEPTION 'No available reviewer'; END IF;
  INSERT INTO public.review_assignments (abstract_id, reviewer_id) VALUES (abs_id, pick);
  INSERT INTO public.review_assignment_history (abstract_id, old_reviewer_id, new_reviewer_id, reason, changed_by)
  VALUES (abs_id, old_id, pick, 'Reviewer is an author of this abstract', auth.uid());
  RETURN pick;
END $$;

-- Readable history with names, for admin and SOC
CREATE OR REPLACE FUNCTION public.get_reassignment_history()
 RETURNS TABLE(id uuid, abstract_id uuid, abstract_number integer, title text, old_reviewer text, new_reviewer text, reason text, changed_by text, changed_at timestamptz)
 LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF NOT (private.has_role(auth.uid(), 'admin') OR private.has_role(auth.uid(), 'soc')) THEN RAISE EXCEPTION 'Forbidden'; END IF;
  RETURN QUERY
  SELECT h.id, a.id, a.abstract_number, a.title, po.full_name, pn.full_name, h.reason, pc.full_name, h.changed_at
  FROM public.review_assignment_history h JOIN public.abstracts a ON a.id = h.abstract_id
  LEFT JOIN public.profiles po ON po.id = h.old_reviewer_id
  LEFT JOIN public.profiles pn ON pn.id = h.new_reviewer_id
  LEFT JOIN public.profiles pc ON pc.id = h.changed_by
  ORDER BY h.changed_at DESC;
END $$;

REVOKE EXECUTE ON FUNCTION public.admin_author_conflicts() FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.resolve_author_conflict(uuid) FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.get_reassignment_history() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.admin_author_conflicts() TO authenticated;
GRANT EXECUTE ON FUNCTION public.resolve_author_conflict(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_reassignment_history() TO authenticated;

-- Backfill earlier declines
INSERT INTO public.review_assignment_history (abstract_id, old_reviewer_id, new_reviewer_id, reason, changed_at)
SELECT ra.abstract_id, ra.reviewer_id, NULL, coalesce('Declined: ' || ra.decline_reason, 'Declined'), ra.assigned_at
FROM public.review_assignments ra WHERE ra.status = 'declined_coi';