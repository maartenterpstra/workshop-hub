CREATE TABLE private.backup_reviewers (user_id uuid PRIMARY KEY, created_at timestamptz NOT NULL DEFAULT now());
REVOKE ALL ON private.backup_reviewers FROM public, anon, authenticated;
INSERT INTO private.backup_reviewers (user_id) SELECT id FROM auth.users WHERE lower(email)='matteo.maspero.it@gmail.com' ON CONFLICT DO NOTHING;

CREATE OR REPLACE FUNCTION private.pick_replacement_reviewer(_abstract_id uuid)
 RETURNS uuid LANGUAGE sql SECURITY DEFINER SET search_path TO 'public'
AS $function$
  SELECT ur.user_id FROM public.user_roles ur
  WHERE ur.role = 'reviewer'
    AND ur.user_id NOT IN (SELECT reviewer_id FROM public.review_assignments WHERE abstract_id = _abstract_id)
    AND NOT private.is_reviewer_author(_abstract_id, ur.user_id)
    AND NOT EXISTS (SELECT 1 FROM private.backup_reviewers b WHERE b.user_id = ur.user_id)
  ORDER BY (EXISTS (SELECT 1 FROM public.reviewer_expertise re JOIN public.abstracts a ON a.id = _abstract_id
                    WHERE re.reviewer_id = ur.user_id AND re.topic_id = a.topic_id)) DESC,
           (SELECT count(*) FROM public.review_assignments x WHERE x.reviewer_id = ur.user_id AND x.status <> 'declined_coi'),
           random()
  LIMIT 1;
$function$;

CREATE OR REPLACE FUNCTION private.assign_reviewers_for_abstract()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public', 'private'
AS $function$
DECLARE
  _rec RECORD;
  _needed int := 5;
BEGIN
  FOR _rec IN
    SELECT r.user_id AS reviewer_id
    FROM public.user_roles r
    JOIN public.reviewer_expertise re ON re.reviewer_id = r.user_id AND re.topic_id = NEW.topic_id
    LEFT JOIN public.review_assignments ra ON ra.reviewer_id = r.user_id
    WHERE r.role = 'reviewer'::app_role AND r.user_id <> NEW.submitted_by AND NEW.topic_id IS NOT NULL
      AND NOT EXISTS (SELECT 1 FROM private.backup_reviewers b WHERE b.user_id = r.user_id)
    GROUP BY r.user_id
    ORDER BY COUNT(ra.id) ASC, random()
    LIMIT _needed
  LOOP
    INSERT INTO public.review_assignments (abstract_id, reviewer_id, status) VALUES (NEW.id, _rec.reviewer_id, 'pending') ON CONFLICT DO NOTHING;
  END LOOP;

  SELECT 5 - COUNT(*) INTO _needed FROM public.review_assignments WHERE abstract_id = NEW.id;

  IF _needed > 0 THEN
    FOR _rec IN
      SELECT r.user_id AS reviewer_id
      FROM public.user_roles r
      LEFT JOIN public.review_assignments ra ON ra.reviewer_id = r.user_id
      WHERE r.role = 'reviewer'::app_role AND r.user_id <> NEW.submitted_by
        AND NOT EXISTS (SELECT 1 FROM private.backup_reviewers b WHERE b.user_id = r.user_id)
        AND NOT EXISTS (SELECT 1 FROM public.review_assignments x WHERE x.abstract_id = NEW.id AND x.reviewer_id = r.user_id)
      GROUP BY r.user_id
      ORDER BY COUNT(ra.id) ASC, random()
      LIMIT _needed
    LOOP
      INSERT INTO public.review_assignments (abstract_id, reviewer_id, status) VALUES (NEW.id, _rec.reviewer_id, 'pending') ON CONFLICT DO NOTHING;
    END LOOP;
  END IF;
  RETURN NEW;
END;
$function$;