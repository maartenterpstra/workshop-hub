-- 1. Reviewers see assigned work only after submissions close (demo excepted) and never their own abstracts
CREATE OR REPLACE FUNCTION private.review_material_released(_abstract_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT _abstract_id = '00000000-0000-4000-a000-000000000001'::uuid
      OR coalesce((SELECT c.debug_mode OR (c.submission_closes_at IS NOT NULL AND now() >= c.submission_closes_at)
                   FROM public.app_config c WHERE c.id = true), false);
$$;
REVOKE ALL ON FUNCTION private.review_material_released(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.review_material_released(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.is_reviewer_author(uuid, uuid) TO authenticated, service_role;

DROP POLICY "Reviewers read own confirmed assignments" ON public.review_assignments;
CREATE POLICY "Reviewers read own confirmed assignments" ON public.review_assignments
  FOR SELECT TO authenticated
  USING (reviewer_id = (SELECT auth.uid())
    AND (SELECT private.has_role((SELECT auth.uid()), 'reviewer'::public.app_role))
    AND private.is_reviewers_confirmed(abstract_id)
    AND private.review_material_released(abstract_id)
    AND NOT private.is_reviewer_author(abstract_id, reviewer_id));

DROP POLICY "Reviewers read confirmed assigned abstracts" ON public.abstracts;
CREATE POLICY "Reviewers read confirmed assigned abstracts" ON public.abstracts
  FOR SELECT TO authenticated
  USING (reviewers_confirmed_at IS NOT NULL
    AND status <> 'withdrawn'::public.abstract_status
    AND (SELECT private.has_role((SELECT auth.uid()), 'reviewer'::public.app_role))
    AND private.review_material_released(id)
    AND EXISTS (SELECT 1 FROM public.review_assignments ra
      WHERE ra.abstract_id = abstracts.id AND ra.reviewer_id = (SELECT auth.uid())
        AND ra.status <> 'declined_coi'::public.assignment_status
        AND NOT private.is_reviewer_author(ra.abstract_id, ra.reviewer_id)));

DROP POLICY "Reviewers read assigned abstract files" ON storage.objects;
CREATE POLICY "Reviewers read assigned abstract files" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'abstracts'
    AND (SELECT private.has_role((SELECT auth.uid()), 'reviewer'::public.app_role))
    AND EXISTS (SELECT 1 FROM public.abstracts a JOIN public.review_assignments ra ON ra.abstract_id = a.id
      WHERE ra.reviewer_id = (SELECT auth.uid()) AND ra.status <> 'declined_coi'::public.assignment_status
        AND a.file_path = objects.name AND a.status <> 'withdrawn'::public.abstract_status
        AND a.reviewers_confirmed_at IS NOT NULL
        AND private.review_material_released(a.id)
        AND NOT private.is_reviewer_author(a.id, ra.reviewer_id)));

DROP POLICY "Reviewers read assigned abstract figures" ON storage.objects;
CREATE POLICY "Reviewers read assigned abstract figures" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'abstracts'
    AND (SELECT private.has_role((SELECT auth.uid()), 'reviewer'::public.app_role))
    AND EXISTS (SELECT 1 FROM public.abstracts a JOIN public.review_assignments ra ON ra.abstract_id = a.id
      WHERE ra.reviewer_id = (SELECT auth.uid()) AND ra.status <> 'declined_coi'::public.assignment_status
        AND objects.name = ANY (a.figure_paths) AND a.status <> 'withdrawn'::public.abstract_status
        AND a.reviewers_confirmed_at IS NOT NULL
        AND private.review_material_released(a.id)
        AND NOT private.is_reviewer_author(a.id, ra.reviewer_id)));

-- 2. Author-supplied author lists no longer replace reviewers on their own; admins resolve the conflict
CREATE OR REPLACE FUNCTION private.swap_author_reviewers_trg()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF auth.uid() IS NOT NULL
     AND NOT private.has_role(auth.uid(), 'admin'::public.app_role)
     AND NOT private.has_role(auth.uid(), 'soc'::public.app_role) THEN
    RETURN NULL;
  END IF;
  PERFORM private.swap_author_reviewers(NEW.abstract_id);
  RETURN NULL;
END $$;

-- 3. System-set timestamps
CREATE OR REPLACE FUNCTION private.stamp_submission_error()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $$
BEGIN
  NEW.created_at := now();
  RETURN NEW;
END $$;
CREATE TRIGGER trg_stamp_submission_error BEFORE INSERT ON public.submission_errors
  FOR EACH ROW EXECUTE FUNCTION private.stamp_submission_error();

CREATE OR REPLACE FUNCTION private.stamp_review_submitted_at()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    IF TG_OP = 'INSERT' THEN NEW.submitted_at := coalesce(NEW.submitted_at, now()); END IF;
    RETURN NEW;
  END IF;
  NEW.submitted_at := now();
  RETURN NEW;
END $$;
CREATE TRIGGER trg_stamp_review_submitted_at BEFORE INSERT OR UPDATE ON public.reviews
  FOR EACH ROW EXECUTE FUNCTION private.stamp_review_submitted_at();

-- 4. Co-authors do not read disclosures
DROP POLICY "Co-authors read disclosures" ON public.abstract_disclosures;

-- 5. Only current reviewers write reviews or change assignment progress
CREATE POLICY "Only current reviewers submit reviews" ON public.reviews
  AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK ((SELECT private.has_role((SELECT auth.uid()), 'reviewer'::public.app_role)));
CREATE POLICY "Only current reviewers change reviews" ON public.reviews
  AS RESTRICTIVE FOR UPDATE TO authenticated
  USING ((SELECT private.has_role((SELECT auth.uid()), 'reviewer'::public.app_role)))
  WITH CHECK ((SELECT private.has_role((SELECT auth.uid()), 'reviewer'::public.app_role)));
CREATE POLICY "Only current reviewers or admins change assignments" ON public.review_assignments
  AS RESTRICTIVE FOR UPDATE TO authenticated
  USING ((SELECT private.has_role((SELECT auth.uid()), 'reviewer'::public.app_role))
      OR (SELECT private.has_role((SELECT auth.uid()), 'admin'::public.app_role)))
  WITH CHECK ((SELECT private.has_role((SELECT auth.uid()), 'reviewer'::public.app_role))
      OR (SELECT private.has_role((SELECT auth.uid()), 'admin'::public.app_role)));

-- 6. A review can be declined once
CREATE OR REPLACE FUNCTION public.decline_review(_assignment_id uuid, _reason text DEFAULT NULL::text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE abs_id uuid; cur text; r text;
BEGIN
  IF auth.uid() IS NULL OR NOT private.has_role(auth.uid(), 'reviewer'::public.app_role) THEN
    RAISE EXCEPTION 'Assignment not found';
  END IF;
  SELECT ra.abstract_id, ra.status::text INTO abs_id, cur FROM public.review_assignments ra
   WHERE ra.id = _assignment_id AND ra.reviewer_id = auth.uid() FOR UPDATE;
  IF abs_id IS NULL THEN RAISE EXCEPTION 'Assignment not found'; END IF;
  IF cur = 'declined_coi' THEN RAISE EXCEPTION 'This review was already declined'; END IF;
  IF EXISTS (SELECT 1 FROM public.reviews WHERE assignment_id = _assignment_id) THEN
    RAISE EXCEPTION 'You already submitted a review for this abstract; contact the organisers';
  END IF;
  r := nullif(left(trim(coalesce(_reason,'')),500),'');
  UPDATE public.review_assignments SET status = 'declined_coi', decline_reason = r WHERE id = _assignment_id;
  INSERT INTO public.review_assignment_history (abstract_id, old_reviewer_id, new_reviewer_id, reason, changed_by)
  VALUES (abs_id, auth.uid(), NULL, coalesce('Declined: ' || r, 'Declined'), auth.uid());
END $function$;

-- 7. Co-authors get a limited author list instead of the full author records
DROP POLICY "Co-authors read abstract authors" ON public.abstract_authors;

CREATE OR REPLACE FUNCTION public.get_coauthored_author_lists()
RETURNS TABLE(abstract_id uuid, name text, author_order integer, is_presenting boolean, has_email boolean, is_self boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT au.abstract_id, au.name, au.author_order, au.is_presenting, au.email IS NOT NULL,
         au.email IS NOT NULL AND coalesce(auth.jwt() ->> 'email', '') <> ''
           AND lower(trim(au.email)) = lower(auth.jwt() ->> 'email')
  FROM public.abstract_authors au
  WHERE au.abstract_id IN (SELECT public.my_coauthored_abstract_ids())
  ORDER BY au.abstract_id, au.author_order;
$$;
REVOKE ALL ON FUNCTION public.get_coauthored_author_lists() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_coauthored_author_lists() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.get_presenter_options(_abstract_id uuid)
RETURNS TABLE(id uuid, name text, affiliation text, is_presenting boolean, is_substitute boolean, on_behalf_of_name text, author_order integer)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE full_access boolean; talk_access boolean;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not signed in'; END IF;
  full_access := private.has_role(auth.uid(), 'admin'::public.app_role)
    OR EXISTS (SELECT 1 FROM public.abstracts a WHERE a.id = _abstract_id AND a.submitted_by = auth.uid());
  talk_access := full_access OR (private.is_abstract_coauthor(_abstract_id) AND EXISTS (
    SELECT 1 FROM public.abstract_decisions d JOIN public.abstracts a ON a.id = d.abstract_id
    WHERE d.abstract_id = _abstract_id AND d.decision = 'oral' AND d.confirmed_at IS NOT NULL
      AND d.emailed_at IS NOT NULL AND a.status::text <> 'withdrawn'));
  IF NOT talk_access THEN RETURN; END IF;
  RETURN QUERY
  SELECT au.id, au.name,
         CASE WHEN full_access OR au.is_presenting THEN au.affiliation END,
         au.is_presenting, au.is_substitute,
         CASE WHEN full_access OR au.is_presenting THEN au.on_behalf_of_name END,
         au.author_order
  FROM public.abstract_authors au WHERE au.abstract_id = _abstract_id ORDER BY au.author_order;
END $$;
REVOKE ALL ON FUNCTION public.get_presenter_options(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_presenter_options(uuid) TO authenticated, service_role;

-- 8. Decision responses: committee, the submitter, or the verified first author of that abstract, with the author role
CREATE OR REPLACE FUNCTION private.is_verified_first_author(_abstract_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT public.my_mailbox_verified() AND coalesce(auth.jwt() ->> 'email', '') <> '' AND EXISTS (
    SELECT 1 FROM public.abstract_authors au
    WHERE au.abstract_id = _abstract_id AND au.email IS NOT NULL
      AND lower(trim(au.email)) = lower(auth.jwt() ->> 'email')
      AND au.author_order = (SELECT min(x.author_order) FROM public.abstract_authors x
                             WHERE x.abstract_id = _abstract_id AND x.email IS NOT NULL));
$$;
REVOKE ALL ON FUNCTION private.is_verified_first_author(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.is_verified_first_author(uuid) TO authenticated, service_role;

DROP POLICY "Authors and committee read decision responses" ON public.abstract_decision_responses;
CREATE POLICY "Authors and committee read decision responses" ON public.abstract_decision_responses
  FOR SELECT TO authenticated
  USING ((SELECT private.has_role((SELECT auth.uid()), 'admin'::public.app_role))
      OR (SELECT private.has_role((SELECT auth.uid()), 'soc'::public.app_role))
      OR ((SELECT private.has_role((SELECT auth.uid()), 'author'::public.app_role))
          AND (EXISTS (SELECT 1 FROM public.abstracts a
                       WHERE a.id = abstract_decision_responses.abstract_id AND a.submitted_by = (SELECT auth.uid()))
               OR private.is_verified_first_author(abstract_decision_responses.abstract_id))));

-- 9. Author lists follow the same editing window as the rest of the abstract
CREATE OR REPLACE FUNCTION public.replace_abstract_authors(_abstract_id uuid, _authors jsonb)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE st text; n int;
BEGIN
  SELECT status::text INTO st FROM public.abstracts WHERE id = _abstract_id AND submitted_by = auth.uid();
  IF st IS NULL THEN RAISE EXCEPTION 'Abstract not found'; END IF;
  IF st = 'withdrawn' THEN RAISE EXCEPTION 'Withdrawn abstracts cannot be edited'; END IF;
  IF NOT ((st = 'submitted' AND private.submission_window_is_open()) OR private.revision_open(_abstract_id)) THEN
    RAISE EXCEPTION 'The editing period is closed; contact the organisers to change authors';
  END IF;
  IF EXISTS (SELECT 1 FROM public.app_config WHERE id = true AND schedule_published_at IS NOT NULL) THEN
    RAISE EXCEPTION 'The programme has been published; contact the organisers to change authors';
  END IF;
  n := jsonb_array_length(_authors);
  IF n < 1 OR n > 30 THEN RAISE EXCEPTION 'Provide between 1 and 30 authors'; END IF;
  IF EXISTS (SELECT 1 FROM jsonb_array_elements(_authors) e WHERE length(trim(coalesce(e->>'name',''))) = 0 OR length(e->>'name') > 200) THEN
    RAISE EXCEPTION 'Each author needs a name (max 200 characters)';
  END IF;
  IF (SELECT count(*) FROM jsonb_array_elements(_authors) e WHERE coalesce((e->>'is_presenting')::boolean,false)) <> 1 THEN
    RAISE EXCEPTION 'Choose exactly one presenting author';
  END IF;
  DELETE FROM public.abstract_authors WHERE abstract_id = _abstract_id;
  INSERT INTO public.abstract_authors (abstract_id, name, affiliation, email, is_presenting, author_order)
  SELECT _abstract_id, trim(e->>'name'), nullif(left(trim(coalesce(e->>'affiliation','')),300),''),
         nullif(left(trim(coalesce(e->>'email','')),254),''), coalesce((e->>'is_presenting')::boolean,false), o::int
  FROM jsonb_array_elements(_authors) WITH ORDINALITY AS t(e, o);
END $function$;

-- 10. An abstract can only reference files in its submitter's folder
CREATE OR REPLACE FUNCTION private.guard_abstract_file_paths()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE prefix text := NEW.submitted_by::text || '/';
BEGIN
  IF auth.uid() IS NULL OR private.has_role(auth.uid(), 'admin'::public.app_role) THEN RETURN NEW; END IF;
  IF TG_OP = 'UPDATE' AND NEW.file_path IS NOT DISTINCT FROM OLD.file_path
     AND NEW.figure_paths IS NOT DISTINCT FROM OLD.figure_paths
     AND NEW.submitted_by = OLD.submitted_by THEN RETURN NEW; END IF;
  IF (NEW.file_path IS NOT NULL AND NOT starts_with(NEW.file_path, prefix))
     OR EXISTS (SELECT 1 FROM unnest(coalesce(NEW.figure_paths, '{}'::text[])) f WHERE f IS NULL OR NOT starts_with(f, prefix)) THEN
    RAISE EXCEPTION 'Abstract files must be uploaded by the submitting author';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER trg_guard_abstract_file_paths BEFORE INSERT OR UPDATE ON public.abstracts
  FOR EACH ROW EXECUTE FUNCTION private.guard_abstract_file_paths();