CREATE OR REPLACE FUNCTION public.mailbox_verified_for(_user_id uuid, _email text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM private.mailbox_verifications mv
    WHERE mv.user_id = _user_id AND mv.verified_at IS NOT NULL AND lower(mv.email) = lower(_email))
$$;
REVOKE EXECUTE ON FUNCTION public.mailbox_verified_for(uuid, text) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.mailbox_verified_for(uuid, text) TO service_role;

DROP POLICY "Reviewers read own reviews" ON public.reviews;
CREATE POLICY "Reviewers read own reviews" ON public.reviews FOR SELECT TO authenticated
USING (EXISTS (SELECT 1 FROM public.review_assignments ra
  WHERE ra.id = reviews.assignment_id AND ra.reviewer_id = auth.uid() AND ra.status <> 'declined_coi'::assignment_status));