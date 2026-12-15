CREATE TABLE private.super_admins (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);
REVOKE ALL ON private.super_admins FROM PUBLIC, anon, authenticated;
ALTER TABLE private.super_admins ENABLE ROW LEVEL SECURITY;

INSERT INTO private.super_admins (user_id)
SELECT id FROM auth.users WHERE lower(email) = 'm.maspero@umcutrecht.nl';

CREATE OR REPLACE FUNCTION private.is_super_admin(_uid uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT EXISTS (SELECT 1 FROM private.super_admins s WHERE s.user_id = _uid)
     AND EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = _uid AND r.role = 'admin');
$$;

-- Super admins are exempt from the "nobody decides on their own abstract" rule.
CREATE OR REPLACE FUNCTION private.is_own_abstract(_abstract_id uuid, _uid uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT NOT private.is_super_admin(_uid) AND (
         EXISTS (SELECT 1 FROM public.abstracts a WHERE a.id = _abstract_id AND a.submitted_by = _uid)
      OR EXISTS (SELECT 1 FROM public.abstract_authors au JOIN auth.users u ON u.id = _uid
                 WHERE au.abstract_id = _abstract_id AND au.email IS NOT NULL AND lower(trim(au.email)) = lower(u.email)));
$$;

CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT private.is_super_admin(auth.uid());
$$;
REVOKE ALL ON FUNCTION public.is_super_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_super_admin() TO authenticated;