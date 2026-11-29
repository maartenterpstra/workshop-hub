CREATE OR REPLACE FUNCTION private.is_reviewer_author(_abstract_id uuid, _reviewer_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT EXISTS (SELECT 1 FROM public.abstracts a WHERE a.id = _abstract_id AND a.submitted_by = _reviewer_id)
      OR EXISTS (SELECT 1 FROM public.abstract_authors au JOIN auth.users u ON u.id = _reviewer_id
                 WHERE au.abstract_id = _abstract_id AND au.email IS NOT NULL
                   AND lower(trim(au.email)) = lower(u.email));
$$;
REVOKE ALL ON FUNCTION private.is_reviewer_author(uuid, uuid) FROM PUBLIC, anon;

CREATE OR REPLACE FUNCTION private.pick_replacement_reviewer(_abstract_id uuid)
RETURNS uuid LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT ur.user_id FROM public.user_roles ur
  WHERE ur.role = 'reviewer'
    AND ur.user_id NOT IN (SELECT reviewer_id FROM public.review_assignments WHERE abstract_id = _abstract_id)
    AND NOT private.is_reviewer_author(_abstract_id, ur.user_id)
  ORDER BY (EXISTS (SELECT 1 FROM public.reviewer_expertise re JOIN public.abstracts a ON a.id = _abstract_id
                    WHERE re.reviewer_id = ur.user_id AND re.topic_id = a.topic_id)) DESC,
           (SELECT count(*) FROM public.review_assignments x WHERE x.reviewer_id = ur.user_id AND x.status <> 'declined_coi'),
           random()
  LIMIT 1;
$$;
REVOKE ALL ON FUNCTION private.pick_replacement_reviewer(uuid) FROM PUBLIC, anon;

CREATE OR REPLACE FUNCTION private.guard_reviewer_not_author()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF private.is_reviewer_author(NEW.abstract_id, NEW.reviewer_id) THEN
    RAISE EXCEPTION 'Reviewer is an author of this abstract';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_guard_reviewer_not_author ON public.review_assignments;
CREATE TRIGGER trg_guard_reviewer_not_author BEFORE INSERT OR UPDATE OF reviewer_id, abstract_id
  ON public.review_assignments FOR EACH ROW EXECUTE FUNCTION private.guard_reviewer_not_author();

-- swap conflicting unreviewed assignments on abstracts whose panel is not yet confirmed
CREATE OR REPLACE FUNCTION private.swap_author_reviewers(_abstract_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE r record; pick uuid;
BEGIN
  IF EXISTS (SELECT 1 FROM public.abstracts WHERE id = _abstract_id AND reviewers_confirmed_at IS NOT NULL) THEN RETURN; END IF;
  FOR r IN SELECT ra.id FROM public.review_assignments ra
           WHERE ra.abstract_id = _abstract_id AND private.is_reviewer_author(_abstract_id, ra.reviewer_id)
             AND NOT EXISTS (SELECT 1 FROM public.reviews rv WHERE rv.assignment_id = ra.id)
  LOOP
    DELETE FROM public.reviewer_notes WHERE assignment_id = r.id;
    DELETE FROM public.review_assignments WHERE id = r.id;
    pick := private.pick_replacement_reviewer(_abstract_id);
    IF pick IS NOT NULL THEN
      INSERT INTO public.review_assignments (abstract_id, reviewer_id, status) VALUES (_abstract_id, pick, 'pending');
    END IF;
  END LOOP;
END $$;
REVOKE ALL ON FUNCTION private.swap_author_reviewers(uuid) FROM PUBLIC, anon;

CREATE OR REPLACE FUNCTION private.swap_author_reviewers_trg()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  PERFORM private.swap_author_reviewers(NEW.abstract_id);
  RETURN NULL;
END $$;
DROP TRIGGER IF EXISTS trg_swap_author_reviewers ON public.abstract_authors;
CREATE TRIGGER trg_swap_author_reviewers AFTER INSERT OR UPDATE OF email
  ON public.abstract_authors FOR EACH ROW EXECUTE FUNCTION private.swap_author_reviewers_trg();

CREATE OR REPLACE FUNCTION public.reassign_review(_assignment_id uuid, _reviewer_id uuid DEFAULT NULL::uuid)
 RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE abs_id uuid; pick uuid;
BEGIN
  IF NOT private.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Forbidden'; END IF;
  SELECT ra.abstract_id INTO abs_id FROM public.review_assignments ra
  WHERE ra.id = _assignment_id AND ra.status = 'declined_coi';
  IF abs_id IS NULL THEN RAISE EXCEPTION 'Declined assignment not found'; END IF;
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
  RETURN pick;
END $function$;

SELECT private.swap_author_reviewers(id) FROM public.abstracts
WHERE id IN ('9379bcc7-8aeb-41f8-a6c7-ea5cff9ed9cc','4b3b0506-dfbe-4d15-a937-23655fffc735','2e718549-8f07-432c-989e-e8d9f0e81c7f','31073c57-993a-4d1c-984b-819f8a53379d')
   OR id IN (SELECT abstract_id FROM public.review_assignments WHERE id IN ('9379bcc7-8aeb-41f8-a6c7-ea5cff9ed9cc','4b3b0506-dfbe-4d15-a937-23655fffc735','2e718549-8f07-432c-989e-e8d9f0e81c7f','31073c57-993a-4d1c-984b-819f8a53379d'));