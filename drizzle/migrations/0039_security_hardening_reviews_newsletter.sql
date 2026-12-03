CREATE OR REPLACE FUNCTION public.my_coauthor_count()
 RETURNS integer LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT CASE WHEN NOT public.my_mailbox_verified() THEN 0 ELSE (
    SELECT count(DISTINCT au.abstract_id)::int FROM public.abstract_authors au
    JOIN public.abstracts a ON a.id = au.abstract_id
    JOIN auth.users u ON u.id = auth.uid()
    WHERE a.submitted_by <> u.id AND au.email IS NOT NULL AND lower(trim(au.email)) = lower(u.email)) END
$$;

CREATE OR REPLACE FUNCTION private.password_ok(_uid uuid) RETURNS boolean
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT NOT coalesce((SELECT must_change_password FROM public.profiles WHERE id = _uid), false)
$$;
GRANT EXECUTE ON FUNCTION private.password_ok(uuid) TO authenticated;

CREATE POLICY "Reviewers must set a password before reading assignments" ON public.review_assignments
  AS RESTRICTIVE FOR ALL TO authenticated
  USING (reviewer_id <> (select auth.uid()) OR (select private.password_ok((select auth.uid()))))
  WITH CHECK (reviewer_id <> (select auth.uid()) OR (select private.password_ok((select auth.uid()))));

CREATE OR REPLACE FUNCTION private.guard_reviewer_not_author()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND (NEW.abstract_id IS DISTINCT FROM OLD.abstract_id OR NEW.reviewer_id IS DISTINCT FROM OLD.reviewer_id)
     AND NOT private.has_role(auth.uid(), 'admin'::app_role) AND auth.uid() IS NOT NULL THEN
    RAISE EXCEPTION 'Assignments cannot be moved to another abstract or reviewer';
  END IF;
  IF TG_OP = 'INSERT' OR NEW.abstract_id IS DISTINCT FROM OLD.abstract_id OR NEW.reviewer_id IS DISTINCT FROM OLD.reviewer_id THEN
    IF private.is_reviewer_author(NEW.abstract_id, NEW.reviewer_id) THEN
      RAISE EXCEPTION 'Reviewer is an author of this abstract';
    END IF;
    IF NOT private.has_role(NEW.reviewer_id, 'reviewer'::app_role) THEN
      RAISE EXCEPTION 'Only reviewers can be assigned';
    END IF;
    IF auth.uid() IS NOT NULL AND NEW.reviewer_id = auth.uid() THEN
      RAISE EXCEPTION 'You cannot assign yourself as a reviewer';
    END IF;
  END IF;
  RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION private.guard_abstract_status()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF coalesce(auth.role(), '') = 'service_role' OR auth.uid() IS NULL AND current_user IN ('postgres','supabase_admin') THEN RETURN NEW; END IF;
  IF (NEW.reviewers_confirmed_at IS DISTINCT FROM OLD.reviewers_confirmed_at OR NEW.reviewers_confirmed_by IS DISTINCT FROM OLD.reviewers_confirmed_by)
     AND (NOT private.has_role(auth.uid(), 'admin'::app_role) OR private.is_own_abstract(OLD.id, auth.uid())) THEN
    RAISE EXCEPTION 'Only an admin who is not an author can confirm reviewers for this abstract';
  END IF;
  IF NEW.status IS NOT DISTINCT FROM OLD.status THEN RETURN NEW; END IF;
  IF OLD.submitted_by = auth.uid()
     AND OLD.status::text IN ('submitted','withdrawn') AND NEW.status::text IN ('submitted','withdrawn') THEN
    RETURN NEW;
  END IF;
  IF private.has_role(auth.uid(), 'admin'::app_role) AND NOT private.is_own_abstract(OLD.id, auth.uid()) THEN RETURN NEW; END IF;
  RAISE EXCEPTION 'Only an admin who is not an author can change the status of this abstract';
END $$;

ALTER TABLE public.newsletter_subscribers
  ADD COLUMN resubscribe_token uuid,
  ADD COLUMN resubscribe_expires_at timestamptz,
  ADD COLUMN resubscribe_sent_at timestamptz;