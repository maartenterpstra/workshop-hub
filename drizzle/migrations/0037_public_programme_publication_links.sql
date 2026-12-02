CREATE FUNCTION public.get_public_schedule_v2() RETURNS TABLE(session_id text,kind text,slot_position integer,start_time text,end_time text,title text,presenter text,authors text,publication_slug text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT s.session_id,s.kind,s.position,s.start_time,s.end_time,a.title,
 (SELECT au.name FROM public.abstract_authors au WHERE au.abstract_id=a.id ORDER BY au.is_presenting DESC,au.author_order LIMIT 1),
 (SELECT string_agg(au.name,', ' ORDER BY au.author_order) FROM public.abstract_authors au WHERE au.abstract_id=a.id),
 (SELECT p.slug FROM public.abstract_publications p WHERE p.abstract_id=a.id AND p.environment='production' AND p.status='published')
 FROM public.schedule_slots s JOIN public.abstracts a ON a.id=s.abstract_id JOIN public.abstract_decisions d ON d.abstract_id=a.id
 WHERE EXISTS (SELECT 1 FROM public.app_config c WHERE c.id=true AND c.schedule_published_at IS NOT NULL)
 AND a.status::text<>'withdrawn' AND d.decision='oral' AND d.confirmed_at IS NOT NULL AND s.kind='oral'
 ORDER BY s.session_id,s.position;
$$;
REVOKE ALL ON FUNCTION public.get_public_schedule_v2() FROM public;
GRANT EXECUTE ON FUNCTION public.get_public_schedule_v2() TO anon,authenticated,service_role;