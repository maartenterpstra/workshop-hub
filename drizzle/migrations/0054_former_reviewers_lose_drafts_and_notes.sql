CREATE POLICY "Only current reviewers reach drafts" ON public.review_drafts
  AS RESTRICTIVE FOR ALL TO authenticated
  USING ((SELECT private.has_role((SELECT auth.uid()), 'reviewer'::public.app_role)))
  WITH CHECK ((SELECT private.has_role((SELECT auth.uid()), 'reviewer'::public.app_role)));

CREATE POLICY "Only current reviewers reach notes" ON public.reviewer_notes
  AS RESTRICTIVE FOR ALL TO authenticated
  USING ((SELECT private.has_role((SELECT auth.uid()), 'reviewer'::public.app_role)))
  WITH CHECK ((SELECT private.has_role((SELECT auth.uid()), 'reviewer'::public.app_role)));