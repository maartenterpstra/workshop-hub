DROP POLICY IF EXISTS "Reviewers read confirmed assigned abstracts" ON public.abstracts;
CREATE POLICY "Reviewers read confirmed assigned abstracts" ON public.abstracts
FOR SELECT TO authenticated
USING (
  reviewers_confirmed_at IS NOT NULL
  AND status <> 'withdrawn'::public.abstract_status
  AND (SELECT private.has_role((SELECT auth.uid()), 'reviewer'::public.app_role))
  AND EXISTS (
    SELECT 1 FROM public.review_assignments ra
    WHERE ra.abstract_id = abstracts.id
      AND ra.reviewer_id = (SELECT auth.uid())
      AND ra.status <> 'declined_coi'::public.assignment_status
  )
);

DROP POLICY IF EXISTS "Reviewers read own confirmed assignments" ON public.review_assignments;
CREATE POLICY "Reviewers read own confirmed assignments" ON public.review_assignments
FOR SELECT TO authenticated
USING (
  reviewer_id = (SELECT auth.uid())
  AND (SELECT private.has_role((SELECT auth.uid()), 'reviewer'::public.app_role))
  AND private.is_reviewers_confirmed(abstract_id)
);

DROP POLICY IF EXISTS "Reviewers read assigned abstract files" ON storage.objects;
CREATE POLICY "Reviewers read assigned abstract files" ON storage.objects
FOR SELECT TO authenticated
USING (
  bucket_id = 'abstracts'
  AND (SELECT private.has_role((SELECT auth.uid()), 'reviewer'::public.app_role))
  AND EXISTS (
    SELECT 1 FROM public.abstracts a
    JOIN public.review_assignments ra ON ra.abstract_id = a.id
    WHERE ra.reviewer_id = (SELECT auth.uid())
      AND ra.status <> 'declined_coi'::public.assignment_status
      AND a.file_path = objects.name
      AND a.status <> 'withdrawn'::public.abstract_status
      AND a.reviewers_confirmed_at IS NOT NULL
  )
);

DROP POLICY IF EXISTS "Reviewers read assigned abstract figures" ON storage.objects;
CREATE POLICY "Reviewers read assigned abstract figures" ON storage.objects
FOR SELECT TO authenticated
USING (
  bucket_id = 'abstracts'
  AND (SELECT private.has_role((SELECT auth.uid()), 'reviewer'::public.app_role))
  AND EXISTS (
    SELECT 1 FROM public.abstracts a
    JOIN public.review_assignments ra ON ra.abstract_id = a.id
    WHERE ra.reviewer_id = (SELECT auth.uid())
      AND ra.status <> 'declined_coi'::public.assignment_status
      AND objects.name = ANY (a.figure_paths)
      AND a.status <> 'withdrawn'::public.abstract_status
      AND a.reviewers_confirmed_at IS NOT NULL
  )
);