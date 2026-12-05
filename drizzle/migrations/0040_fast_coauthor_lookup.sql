CREATE INDEX IF NOT EXISTS abstract_authors_lower_email_idx ON public.abstract_authors (lower(email));
CREATE OR REPLACE FUNCTION public.my_coauthored_abstract_ids()
RETURNS SETOF uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT DISTINCT aa.abstract_id FROM public.abstract_authors aa
  WHERE public.my_mailbox_verified()
    AND lower(aa.email) = lower(coalesce(auth.jwt() ->> 'email', ''))
    AND coalesce(auth.jwt() ->> 'email', '') <> ''
$$;
REVOKE EXECUTE ON FUNCTION public.my_coauthored_abstract_ids() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.my_coauthored_abstract_ids() TO authenticated;