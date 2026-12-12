DROP POLICY IF EXISTS "Reviewers read own reviews" ON public.reviews;
CREATE POLICY "Reviewers read own reviews" ON public.reviews FOR SELECT TO authenticated
USING (
  private.has_role(auth.uid(), 'reviewer'::app_role)
  AND EXISTS (
    SELECT 1 FROM public.review_assignments ra
    JOIN public.abstracts a ON a.id = ra.abstract_id
    WHERE ra.id = reviews.assignment_id
      AND ra.reviewer_id = auth.uid()
      AND ra.status <> 'declined_coi'::assignment_status
      AND a.reviewers_confirmed_at IS NOT NULL
      AND a.status <> 'withdrawn'::abstract_status
  )
);

CREATE OR REPLACE FUNCTION private.guard_abstract_confirmation_on_insert()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT private.has_role(auth.uid(), 'admin'::app_role) THEN
    NEW.reviewers_confirmed_at := NULL;
    NEW.reviewers_confirmed_by := NULL;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_guard_abstract_confirmation_insert ON public.abstracts;
CREATE TRIGGER trg_guard_abstract_confirmation_insert BEFORE INSERT ON public.abstracts
FOR EACH ROW EXECUTE FUNCTION private.guard_abstract_confirmation_on_insert();

CREATE OR REPLACE FUNCTION private.guard_assignment_done_requires_review()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.status = 'done'::assignment_status
     AND OLD.status IS DISTINCT FROM NEW.status
     AND auth.uid() IS NOT NULL
     AND NOT private.has_role(auth.uid(), 'admin'::app_role)
     AND NOT EXISTS (SELECT 1 FROM public.reviews r WHERE r.assignment_id = NEW.id) THEN
    RAISE EXCEPTION 'Submit the review before marking this assignment as done';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_guard_assignment_done ON public.review_assignments;
CREATE TRIGGER trg_guard_assignment_done BEFORE UPDATE OF status ON public.review_assignments
FOR EACH ROW EXECUTE FUNCTION private.guard_assignment_done_requires_review();