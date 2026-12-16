ALTER TABLE public.app_config
  ADD COLUMN abstracts_public_at timestamptz NOT NULL DEFAULT '2027-01-15T23:00:00Z',
  ADD COLUMN dois_public_at timestamptz NOT NULL DEFAULT '2027-04-02T22:00:00Z';

CREATE OR REPLACE FUNCTION public.get_publication_timeline()
RETURNS TABLE(author_response_closes_at timestamptz, abstracts_public_at timestamptz, dois_public_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT c.author_response_closes_at, c.abstracts_public_at, c.dois_public_at
  FROM public.app_config c WHERE c.id = true;
$$;
REVOKE ALL ON FUNCTION public.get_publication_timeline() FROM public;
GRANT EXECUTE ON FUNCTION public.get_publication_timeline() TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.get_public_programme()
RETURNS TABLE(session_id text, kind text, slot_position integer, start_time text, end_time text, title text, presenter text, presenter_affiliation text, on_behalf_of text, authors jsonb, doi text, publication_slug text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  WITH cfg AS (
    SELECT schedule_published_at, abstracts_public_at, dois_public_at FROM public.app_config WHERE id = true
  ), accepted AS (
    SELECT a.id, a.title, a.abstract_number, d.decision, t.display_order
    FROM public.abstracts a
    JOIN public.abstract_decisions d ON d.abstract_id = a.id AND d.confirmed_at IS NOT NULL
    LEFT JOIN public.topics t ON t.id = a.topic_id
    CROSS JOIN cfg
    WHERE cfg.schedule_published_at IS NOT NULL
      AND a.status::text <> 'withdrawn'
      AND a.id <> '00000000-0000-4000-a000-000000000001'
      AND d.decision IN ('oral','poster','online')
  ), permitted AS (
    SELECT a.id, a.abstract_number
    FROM accepted a CROSS JOIN cfg
    WHERE cfg.abstracts_public_at IS NOT NULL AND now() >= cfg.abstracts_public_at
      AND a.abstract_number IS NOT NULL
      AND EXISTS (SELECT 1 FROM public.abstract_decision_responses r WHERE r.abstract_id = a.id AND r.publication_consent)
      AND NOT EXISTS (SELECT 1 FROM public.abstract_publications p WHERE p.abstract_id = a.id AND p.environment = 'production' AND NOT p.rights_confirmed)
  )
  SELECT s.session_id, s.kind, s.position, s.start_time, s.end_time, a.title,
    pr.name, pr.affiliation, CASE WHEN pr.is_substitute THEN pr.on_behalf_of_name END,
    (SELECT coalesce(jsonb_agg(jsonb_build_object('name',au.name,'affiliation',au.affiliation) ORDER BY au.author_order),'[]'::jsonb)
       FROM public.abstract_authors au WHERE au.abstract_id = a.id AND NOT au.is_substitute),
    CASE WHEN cfg.dois_public_at IS NOT NULL AND now() >= cfg.dois_public_at THEN p.doi END,
    permitted.abstract_number::text
  FROM accepted a
  JOIN public.schedule_slots s ON s.abstract_id = a.id AND s.kind = 'oral' AND a.decision = 'oral'
  CROSS JOIN cfg
  LEFT JOIN LATERAL (SELECT au.name,au.affiliation,au.is_substitute,au.on_behalf_of_name FROM public.abstract_authors au WHERE au.abstract_id=a.id ORDER BY au.is_presenting DESC, au.author_order LIMIT 1) pr ON true
  LEFT JOIN permitted ON permitted.id = a.id
  LEFT JOIN LATERAL (SELECT x.doi FROM public.abstract_publications x WHERE x.abstract_id=a.id AND x.environment='production' AND x.status='published' LIMIT 1) p ON true
  UNION ALL
  SELECT 'S' || a.display_order::text, a.decision, NULL, NULL, NULL, a.title,
    NULL, NULL, NULL,
    (SELECT coalesce(jsonb_agg(jsonb_build_object('name',au.name,'affiliation',au.affiliation) ORDER BY au.author_order),'[]'::jsonb)
       FROM public.abstract_authors au WHERE au.abstract_id = a.id AND NOT au.is_substitute),
    CASE WHEN cfg.dois_public_at IS NOT NULL AND now() >= cfg.dois_public_at THEN p.doi END,
    permitted.abstract_number::text
  FROM accepted a
  CROSS JOIN cfg
  LEFT JOIN permitted ON permitted.id = a.id
  LEFT JOIN LATERAL (SELECT x.doi FROM public.abstract_publications x WHERE x.abstract_id=a.id AND x.environment='production' AND x.status='published' LIMIT 1) p ON true
  WHERE a.decision IN ('poster','online') AND a.display_order BETWEEN 1 AND 6
  ORDER BY 1,2,3 NULLS FIRST,6;
$$;
REVOKE ALL ON FUNCTION public.get_public_programme() FROM public;
GRANT EXECUTE ON FUNCTION public.get_public_programme() TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.get_public_abstracts()
RETURNS TABLE(slug text, kind text, title text, creators jsonb, abstract_text text, session_name text, doi text, record_url text, pdf_url text, published_at timestamptz, author_pdf_available boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  WITH cfg AS (
    SELECT schedule_published_at, abstracts_public_at, dois_public_at FROM public.app_config WHERE id = true
  ), accepted AS (
    SELECT a.id, a.abstract_number, a.title, a.background, a.methods, a.results, a.conclusion, a.file_path,
      d.decision, t.name AS session_name
    FROM public.abstracts a
    JOIN public.abstract_decisions d ON d.abstract_id = a.id AND d.confirmed_at IS NOT NULL
    LEFT JOIN public.topics t ON t.id = a.topic_id
    CROSS JOIN cfg
    WHERE cfg.schedule_published_at IS NOT NULL
      AND cfg.abstracts_public_at IS NOT NULL AND now() >= cfg.abstracts_public_at
      AND a.status::text <> 'withdrawn' AND a.abstract_number IS NOT NULL
      AND a.id <> '00000000-0000-4000-a000-000000000001'
      AND d.decision IN ('oral','poster','online')
      AND EXISTS (SELECT 1 FROM public.abstract_decision_responses r WHERE r.abstract_id = a.id AND r.publication_consent)
      AND NOT EXISTS (SELECT 1 FROM public.abstract_publications p WHERE p.abstract_id = a.id AND p.environment = 'production' AND NOT p.rights_confirmed)
  )
  SELECT a.abstract_number::text, a.decision, a.title,
    (SELECT coalesce(jsonb_agg(jsonb_build_object('name',au.name,'affiliation',au.affiliation) ORDER BY au.author_order),'[]'::jsonb)
       FROM public.abstract_authors au WHERE au.abstract_id = a.id AND NOT au.is_substitute),
    concat_ws(E'\n\n', NULLIF(a.background,''), NULLIF(a.methods,''), NULLIF(a.results,''), NULLIF(a.conclusion,'')),
    a.session_name,
    CASE WHEN cfg.dois_public_at IS NOT NULL AND now() >= cfg.dois_public_at THEN p.doi END,
    CASE WHEN cfg.dois_public_at IS NOT NULL AND now() >= cfg.dois_public_at THEN p.record_url END,
    CASE WHEN cfg.dois_public_at IS NOT NULL AND now() >= cfg.dois_public_at THEN p.pdf_url END,
    CASE WHEN cfg.dois_public_at IS NOT NULL AND now() >= cfg.dois_public_at THEN p.published_at END,
    a.file_path IS NOT NULL
  FROM accepted a CROSS JOIN cfg
  LEFT JOIN LATERAL (SELECT x.doi,x.record_url,x.pdf_url,x.published_at FROM public.abstract_publications x WHERE x.abstract_id=a.id AND x.environment='production' AND x.status='published' LIMIT 1) p ON true
  UNION ALL
  SELECT p.slug,p.kind,p.title,p.creators,p.abstract_text,p.session_name,p.doi,p.record_url,p.pdf_url,p.published_at,false
  FROM public.abstract_publications p CROSS JOIN cfg
  WHERE p.environment='production' AND p.status='published' AND p.abstract_id IS NULL
    AND cfg.dois_public_at IS NOT NULL AND now() >= cfg.dois_public_at
  ORDER BY 2,1;
$$;
REVOKE ALL ON FUNCTION public.get_public_abstracts() FROM public;
GRANT EXECUTE ON FUNCTION public.get_public_abstracts() TO anon, authenticated;

COMMENT ON COLUMN public.app_config.abstracts_public_at IS 'Consented abstract text and original author PDFs become public at this moment.';
COMMENT ON COLUMN public.app_config.dois_public_at IS 'Published production DOI details become public and permanent release opens at this moment.';