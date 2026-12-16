ALTER TABLE public.app_config
  ADD COLUMN online_poster_score_threshold numeric NOT NULL DEFAULT 3.0,
  ADD COLUMN author_response_closes_at timestamptz NOT NULL DEFAULT '2027-01-15T22:59:00Z';

COMMENT ON COLUMN public.app_config.online_score_threshold IS 'Physical poster threshold for confirmed non-talk abstracts.';
COMMENT ON COLUMN public.app_config.online_poster_score_threshold IS 'Online poster threshold for confirmed non-talk abstracts below the physical poster threshold.';

ALTER TABLE public.abstract_decisions DROP CONSTRAINT abstract_decisions_outcomes;
ALTER TABLE public.abstract_decisions
  ADD CONSTRAINT abstract_decisions_outcomes CHECK (decision = ANY (ARRAY['oral','poster','online','reject']));

ALTER TABLE public.abstract_publications DROP CONSTRAINT abstract_publications_kind_check;
ALTER TABLE public.abstract_publications
  ADD CONSTRAINT abstract_publications_kind_check CHECK (kind = ANY (ARRAY['oral','poster','online','invited','book']));

CREATE TABLE public.abstract_decision_responses (
  abstract_id uuid PRIMARY KEY REFERENCES public.abstracts(id) ON DELETE CASCADE,
  attendance text NOT NULL CHECK (attendance IN ('attending','not_attending')),
  publication_consent boolean NOT NULL DEFAULT false,
  consent_text_version text NOT NULL DEFAULT '2027-01-15-abstract-cc-by-4',
  original_decision text NOT NULL CHECK (original_decision IN ('oral','poster','online')),
  responded_by uuid NOT NULL REFERENCES public.profiles(id),
  responded_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX abstract_decision_responses_responded_by_idx ON public.abstract_decision_responses(responded_by);
GRANT SELECT ON public.abstract_decision_responses TO authenticated;
GRANT ALL ON public.abstract_decision_responses TO service_role;
ALTER TABLE public.abstract_decision_responses ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authors and committee read decision responses"
ON public.abstract_decision_responses FOR SELECT TO authenticated
USING (
  (select private.has_role((select auth.uid()), 'admin'))
  OR (select private.has_role((select auth.uid()), 'soc'))
  OR EXISTS (
    SELECT 1 FROM public.abstracts a
    WHERE a.id = abstract_id AND a.submitted_by = (select auth.uid())
  )
  OR (
    (select public.my_mailbox_verified())
    AND EXISTS (
      SELECT 1 FROM public.abstract_authors au
      WHERE au.abstract_id = abstract_id
        AND au.email IS NOT NULL
        AND lower(trim(au.email)) = lower(coalesce(auth.jwt() ->> 'email', ''))
        AND au.author_order = (
          SELECT min(x.author_order) FROM public.abstract_authors x
          WHERE x.abstract_id = abstract_id AND x.email IS NOT NULL
        )
    )
  )
);

CREATE OR REPLACE FUNCTION private.guard_decision_lock()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF auth.uid() IS NULL THEN RETURN COALESCE(NEW, OLD); END IF;
  IF current_setting('app.author_decision_response', true) = 'on' THEN RETURN COALESCE(NEW, OLD); END IF;
  IF TG_OP = 'DELETE' THEN
    IF OLD.confirmed_at IS NOT NULL THEN RAISE EXCEPTION 'Decision is confirmed; an admin must unlock it first.'; END IF;
    RETURN OLD;
  END IF;
  IF TG_OP = 'INSERT' THEN NEW.emailed_at := NULL; RETURN NEW; END IF;
  IF OLD.confirmed_at IS NOT NULL THEN
    IF NEW.confirmed_at IS NULL THEN
      IF NOT private.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Only admins can unlock confirmed decisions.'; END IF;
      NEW.emailed_at := NULL;
      RETURN NEW;
    ELSIF NEW.decision IS DISTINCT FROM OLD.decision OR NEW.note IS DISTINCT FROM OLD.note THEN
      RAISE EXCEPTION 'Decision is confirmed; an admin must unlock it first.';
    END IF;
  END IF;
  NEW.emailed_at := OLD.emailed_at;
  RETURN NEW;
END
$function$;

CREATE OR REPLACE FUNCTION private.guard_abstract_status()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF coalesce(auth.role(), '') = 'service_role' OR auth.uid() IS NULL AND current_user IN ('postgres','supabase_admin') THEN RETURN NEW; END IF;
  IF current_setting('app.author_decision_response', true) = 'on' THEN RETURN NEW; END IF;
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
END
$function$;

CREATE OR REPLACE FUNCTION public.respond_to_decision(
  _abstract_id uuid,
  _attending boolean,
  _publication_consent boolean
)
RETURNS TABLE(decision text, attendance text, responded_at timestamptz)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  uid uuid := auth.uid();
  is_admin boolean;
  allowed boolean;
  closes timestamptz;
  current_decision text;
  original text;
  target text;
  answer text;
  stamp timestamptz := now();
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Not signed in'; END IF;
  IF _attending IS NULL THEN RAISE EXCEPTION 'Choose whether a presenter will attend'; END IF;
  IF _publication_consent IS NOT TRUE THEN
    RAISE EXCEPTION 'Explicit permission for abstract publication under CC BY 4.0 is required';
  END IF;
  is_admin := private.has_role(uid, 'admin');
  SELECT c.author_response_closes_at INTO closes FROM public.app_config c WHERE c.id = true;
  IF NOT is_admin AND (closes IS NULL OR now() > closes) THEN
    RAISE EXCEPTION 'The response deadline has passed; contact the organisers';
  END IF;

  SELECT d.decision INTO current_decision
  FROM public.abstract_decisions d
  JOIN public.abstracts a ON a.id = d.abstract_id
  WHERE d.abstract_id = _abstract_id
    AND d.confirmed_at IS NOT NULL
    AND d.emailed_at IS NOT NULL
    AND d.decision IN ('oral','poster','online')
    AND a.status::text <> 'withdrawn';
  IF current_decision IS NULL THEN
    RAISE EXCEPTION 'No official accepted decision is available for this abstract';
  END IF;

  allowed := is_admin OR EXISTS (
    SELECT 1 FROM public.abstracts a WHERE a.id = _abstract_id AND a.submitted_by = uid
  ) OR (
    public.my_mailbox_verified() AND EXISTS (
      SELECT 1 FROM public.abstract_authors au
      WHERE au.abstract_id = _abstract_id
        AND au.email IS NOT NULL
        AND lower(trim(au.email)) = lower(coalesce(auth.jwt() ->> 'email', ''))
        AND au.author_order = (
          SELECT min(x.author_order) FROM public.abstract_authors x
          WHERE x.abstract_id = _abstract_id AND x.email IS NOT NULL
        )
    )
  );
  IF NOT allowed THEN RAISE EXCEPTION 'Only the submitter or verified first author can respond'; END IF;

  SELECT r.original_decision INTO original FROM public.abstract_decision_responses r WHERE r.abstract_id = _abstract_id;
  original := coalesce(original, current_decision);
  answer := CASE WHEN _attending THEN 'attending' ELSE 'not_attending' END;
  target := CASE
    WHEN original = 'online' THEN 'online'
    WHEN _attending THEN original
    ELSE 'online'
  END;

  IF EXISTS (
    SELECT 1 FROM public.abstract_publications p
    WHERE p.abstract_id = _abstract_id AND p.environment = 'production'
      AND p.status = 'published' AND p.kind <> target
  ) THEN
    RAISE EXCEPTION 'The DOI is already public; contact the organisers before changing the presentation format';
  END IF;

  INSERT INTO public.abstract_decision_responses (
    abstract_id, attendance, publication_consent, original_decision, responded_by, responded_at, updated_at
  ) VALUES (
    _abstract_id, answer, true, original, uid, stamp, stamp
  )
  ON CONFLICT (abstract_id) DO UPDATE SET
    attendance = excluded.attendance,
    publication_consent = excluded.publication_consent,
    responded_by = excluded.responded_by,
    responded_at = excluded.responded_at,
    updated_at = excluded.updated_at;

  PERFORM set_config('app.author_decision_response', 'on', true);
  IF target <> current_decision THEN
    UPDATE public.abstract_decisions d SET decision = target WHERE d.abstract_id = _abstract_id;
    UPDATE public.abstracts a SET status = CASE target
      WHEN 'oral' THEN 'accepted_oral'::public.abstract_status
      WHEN 'poster' THEN 'accepted_poster'::public.abstract_status
      ELSE 'accepted_online'::public.abstract_status
    END WHERE a.id = _abstract_id;
  END IF;
  IF target <> 'oral' THEN DELETE FROM public.schedule_slots s WHERE s.abstract_id = _abstract_id; END IF;
  PERFORM set_config('app.author_decision_response', '', true);

  UPDATE public.abstract_publications p SET
    kind = target,
    rights_confirmed = true,
    permission_confirmed_by = uid,
    permission_confirmed_at = stamp
  WHERE p.abstract_id = _abstract_id AND p.status <> 'published';

  RETURN QUERY SELECT target, answer, stamp;
END
$function$;
REVOKE EXECUTE ON FUNCTION public.respond_to_decision(uuid, boolean, boolean) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.respond_to_decision(uuid, boolean, boolean) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.get_published_abstracts()
RETURNS TABLE(slug text, kind text, title text, creators jsonb, abstract_text text, session_name text, doi text, record_url text, pdf_url text, published_at timestamptz)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
 SELECT p.slug,p.kind,p.title,p.creators,p.abstract_text,p.session_name,p.doi,p.record_url,p.pdf_url,p.published_at
 FROM public.abstract_publications p WHERE p.environment='production' AND p.status='published'
 AND (p.abstract_id IS NULL OR EXISTS (
   SELECT 1 FROM public.abstract_decisions d JOIN public.abstracts a ON a.id=d.abstract_id
   WHERE d.abstract_id=p.abstract_id AND d.confirmed_at IS NOT NULL
     AND d.decision IN ('oral','poster','online') AND a.status::text <> 'withdrawn'
 )) ORDER BY p.kind,p.slug;
$function$;

WITH review_averages AS (
  SELECT ra.abstract_id, r.id AS review_id, avg(v.score) AS review_average
  FROM public.reviews r
  JOIN public.review_assignments ra ON ra.id = r.assignment_id
  JOIN public.abstracts a ON a.id = ra.abstract_id
  CROSS JOIN LATERAL (VALUES
    (r.score_technical), (r.score_relevance), (r.score_novelty),
    (r.score_reproducibility), (r.score_fit_session)
  ) AS v(score)
  WHERE ra.status <> 'declined_coi'
    AND a.abstract_number IS NOT NULL
    AND a.status::text <> 'withdrawn'
    AND a.id <> '00000000-0000-4000-a000-000000000001'
  GROUP BY ra.abstract_id, r.id
), abstract_scores AS (
  SELECT abstract_id, avg(review_average) AS score FROM review_averages GROUP BY abstract_id
)
UPDATE public.abstract_decisions d
SET decision = CASE
  WHEN d.decision = 'oral' THEN 'oral'
  WHEN s.score >= c.online_score_threshold THEN 'poster'
  WHEN s.score >= c.online_poster_score_threshold THEN 'online'
  ELSE 'reject'
END
FROM abstract_scores s, public.app_config c
WHERE d.abstract_id = s.abstract_id
  AND c.id = true
  AND d.confirmed_at IS NULL
  AND d.emailed_at IS NULL
  AND d.decision <> 'oral';