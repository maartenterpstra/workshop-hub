CREATE OR REPLACE FUNCTION public.get_public_schedule_v3()
RETURNS TABLE(session_id text, kind text, slot_position integer, start_time text, end_time text, title text, presenter text, presenter_affiliation text, on_behalf_of text, authors jsonb, doi text, publication_slug text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
 SELECT s.session_id,s.kind,s.position,s.start_time,s.end_time,a.title,
  pr.name, pr.affiliation, CASE WHEN pr.is_substitute THEN pr.on_behalf_of_name END,
  (SELECT coalesce(jsonb_agg(jsonb_build_object('name',au.name,'affiliation',au.affiliation) ORDER BY au.author_order),'[]'::jsonb)
     FROM public.abstract_authors au WHERE au.abstract_id=a.id AND NOT au.is_substitute),
  CASE WHEN c.dois_public_at IS NOT NULL AND now() >= c.dois_public_at THEN p.doi END,
  CASE WHEN c.dois_public_at IS NOT NULL AND now() >= c.dois_public_at THEN p.slug END
 FROM public.schedule_slots s JOIN public.abstracts a ON a.id=s.abstract_id JOIN public.abstract_decisions d ON d.abstract_id=a.id
 CROSS JOIN public.app_config c
 LEFT JOIN LATERAL (SELECT au.name,au.affiliation,au.is_substitute,au.on_behalf_of_name FROM public.abstract_authors au WHERE au.abstract_id=a.id ORDER BY au.is_presenting DESC, au.author_order LIMIT 1) pr ON true
 LEFT JOIN LATERAL (SELECT x.doi,x.slug FROM public.abstract_publications x WHERE x.abstract_id=a.id AND x.environment='production' AND x.status='published' LIMIT 1) p ON true
 WHERE c.id=true AND c.schedule_published_at IS NOT NULL
 AND a.status::text<>'withdrawn' AND d.decision='oral' AND d.confirmed_at IS NOT NULL AND s.kind='oral'
 ORDER BY s.session_id,s.position;
$$;
GRANT EXECUTE ON FUNCTION public.get_public_schedule_v3() TO anon, authenticated;