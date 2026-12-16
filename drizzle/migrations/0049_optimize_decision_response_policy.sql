DROP POLICY "Authors and committee read decision responses" ON public.abstract_decision_responses;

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
        AND lower(trim(au.email)) = lower(coalesce((select auth.jwt()) ->> 'email', ''))
        AND au.author_order = (
          SELECT min(x.author_order) FROM public.abstract_authors x
          WHERE x.abstract_id = abstract_id AND x.email IS NOT NULL
        )
    )
  )
);