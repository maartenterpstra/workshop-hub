CREATE OR REPLACE FUNCTION public.admin_reviewer_status()
 RETURNS TABLE(reviewer_id uuid, email text, full_name text, last_sign_in_at timestamp with time zone, must_change_password boolean, assigned integer, reviewed integer)
 LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin') THEN
    RAISE EXCEPTION 'Forbidden';
  END IF;
  RETURN QUERY
  SELECT ur.user_id, u.email::text, p.full_name, u.last_sign_in_at, coalesce(p.must_change_password, true),
    (SELECT count(*)::int FROM public.review_assignments ra JOIN public.abstracts a ON a.id = ra.abstract_id
      WHERE ra.reviewer_id = ur.user_id AND a.abstract_number IS NOT NULL AND a.status <> 'withdrawn' AND ra.status <> 'declined_coi'),
    (SELECT count(*)::int FROM public.review_assignments ra JOIN public.abstracts a ON a.id = ra.abstract_id JOIN public.reviews r ON r.assignment_id = ra.id
      WHERE ra.reviewer_id = ur.user_id AND a.abstract_number IS NOT NULL AND a.status <> 'withdrawn' AND ra.status <> 'declined_coi')
  FROM public.user_roles ur
  JOIN auth.users u ON u.id = ur.user_id
  LEFT JOIN public.profiles p ON p.id = ur.user_id
  WHERE ur.role = 'reviewer'
  ORDER BY p.full_name;
END $function$;