CREATE TABLE public.review_late_permissions (
 assignment_id uuid PRIMARY KEY REFERENCES public.review_assignments(id) ON DELETE CASCADE,
 reviewer_id uuid NOT NULL REFERENCES public.profiles(id),
 expires_at timestamptz NOT NULL
);
CREATE INDEX review_late_permissions_reviewer_idx ON public.review_late_permissions(reviewer_id);
GRANT SELECT ON public.review_late_permissions TO authenticated;
GRANT ALL ON public.review_late_permissions TO service_role;
ALTER TABLE public.review_late_permissions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Reviewers and admins read late permissions" ON public.review_late_permissions FOR SELECT TO authenticated USING (reviewer_id=(SELECT auth.uid()) OR (SELECT private.has_role((SELECT auth.uid()),'admin')));
CREATE FUNCTION private.late_review_allowed(_assignment_id uuid, _unfinished_only boolean DEFAULT true) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT EXISTS (
 SELECT 1 FROM public.review_late_permissions lp JOIN public.review_assignments ra ON ra.id=lp.assignment_id JOIN public.abstracts a ON a.id=ra.abstract_id JOIN auth.users u ON u.id=lp.reviewer_id
 WHERE lp.assignment_id=_assignment_id AND lp.reviewer_id=auth.uid() AND ra.reviewer_id=auth.uid() AND lp.expires_at>now()
 AND ra.status<>'declined_coi' AND a.status<>'withdrawn' AND a.reviewers_confirmed_at IS NOT NULL
 AND u.email_confirmed_at IS NOT NULL AND private.has_role(auth.uid(),'reviewer') AND private.password_ok(auth.uid())
 AND NOT private.is_reviewer_author(a.id,auth.uid())
 AND (NOT _unfinished_only OR NOT EXISTS(SELECT 1 FROM public.reviews r WHERE r.assignment_id=ra.id))
 );
$$;
REVOKE ALL ON FUNCTION private.late_review_allowed(uuid,boolean) FROM public,anon;
GRANT EXECUTE ON FUNCTION private.late_review_allowed(uuid,boolean) TO authenticated,service_role;
ALTER POLICY "Reviewers insert own reviews during review window" ON public.reviews WITH CHECK (
 (private.review_window_is_open() AND EXISTS(SELECT 1 FROM public.review_assignments ra JOIN public.abstracts a ON a.id=ra.abstract_id WHERE ra.id=reviews.assignment_id AND ra.reviewer_id=auth.uid() AND ra.status<>'declined_coi' AND a.reviewers_confirmed_at IS NOT NULL)) OR private.late_review_allowed(assignment_id,true)
);
ALTER POLICY "Reviewers update own assignment status during review window" ON public.review_assignments USING (
 reviewer_id=auth.uid() AND status<>'declined_coi' AND private.is_reviewers_confirmed(abstract_id) AND (private.review_window_is_open() OR private.late_review_allowed(id,false))
) WITH CHECK (
 reviewer_id=auth.uid() AND status<>'declined_coi' AND private.is_reviewers_confirmed(abstract_id) AND (private.review_window_is_open() OR private.late_review_allowed(id,false))
);
CREATE POLICY "Draft saves respect review cutoff" ON public.review_drafts AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (private.review_window_is_open() OR private.late_review_allowed(assignment_id,true));
CREATE POLICY "Draft updates respect review cutoff" ON public.review_drafts AS RESTRICTIVE FOR UPDATE TO authenticated USING (private.review_window_is_open() OR private.late_review_allowed(assignment_id,true)) WITH CHECK (private.review_window_is_open() OR private.late_review_allowed(assignment_id,true));