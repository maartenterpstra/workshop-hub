CREATE OR REPLACE FUNCTION public.is_own_abstract_any(_abstract_id uuid, _uids uuid[])
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM unnest(_uids) u WHERE private.is_own_abstract(_abstract_id, u));
$$;
REVOKE EXECUTE ON FUNCTION public.is_own_abstract_any(uuid, uuid[]) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.is_own_abstract_any(uuid, uuid[]) TO service_role;