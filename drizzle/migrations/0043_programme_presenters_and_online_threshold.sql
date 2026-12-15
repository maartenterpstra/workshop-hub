ALTER TABLE public.app_config ADD COLUMN IF NOT EXISTS online_score_threshold numeric NOT NULL DEFAULT 3.5;
ALTER TABLE public.app_config ADD COLUMN IF NOT EXISTS presenter_change_closes_at timestamptz DEFAULT '2027-03-01 00:00:00+01';
ALTER TABLE public.abstract_authors ADD COLUMN IF NOT EXISTS is_substitute boolean NOT NULL DEFAULT false;
ALTER TABLE public.abstract_authors ADD COLUMN IF NOT EXISTS on_behalf_of_name text;

CREATE OR REPLACE FUNCTION public.set_presenter(_abstract_id uuid, _author_id uuid DEFAULT NULL, _person jsonb DEFAULT NULL)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE is_admin boolean; allowed boolean; closes timestamptz; orig text; nm text; aff text; em text; nxt int;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not signed in'; END IF;
  is_admin := private.has_role(auth.uid(), 'admin');
  IF NOT EXISTS (SELECT 1 FROM public.abstract_decisions d JOIN public.abstracts a ON a.id=d.abstract_id
    WHERE d.abstract_id=_abstract_id AND d.decision='oral' AND d.confirmed_at IS NOT NULL AND a.status::text<>'withdrawn') THEN
    RAISE EXCEPTION 'Only accepted talks can change presenter'; END IF;
  allowed := is_admin OR EXISTS (SELECT 1 FROM public.abstracts WHERE id=_abstract_id AND submitted_by=auth.uid())
    OR (public.my_mailbox_verified() AND EXISTS (SELECT 1 FROM public.abstract_authors WHERE abstract_id=_abstract_id AND is_presenting
        AND lower(email)=lower(coalesce(auth.jwt()->>'email',''))));
  IF NOT allowed THEN RAISE EXCEPTION 'Only the submitter or the presenting author can change the presenter'; END IF;
  SELECT presenter_change_closes_at INTO closes FROM public.app_config WHERE id=true;
  IF NOT is_admin AND closes IS NOT NULL AND now() > closes THEN RAISE EXCEPTION 'Presenter changes are closed; contact the organisers'; END IF;
  SELECT coalesce((SELECT on_behalf_of_name FROM public.abstract_authors WHERE abstract_id=_abstract_id AND is_presenting AND is_substitute LIMIT 1),
    (SELECT name FROM public.abstract_authors WHERE abstract_id=_abstract_id AND is_presenting AND NOT is_substitute LIMIT 1),
    (SELECT name FROM public.abstract_authors WHERE abstract_id=_abstract_id ORDER BY author_order LIMIT 1)) INTO orig;
  DELETE FROM public.abstract_authors WHERE abstract_id=_abstract_id AND is_substitute;
  UPDATE public.abstract_authors SET is_presenting=false WHERE abstract_id=_abstract_id;
  IF _author_id IS NOT NULL THEN
    UPDATE public.abstract_authors SET is_presenting=true WHERE id=_author_id AND abstract_id=_abstract_id AND NOT is_substitute;
    IF NOT FOUND THEN RAISE EXCEPTION 'Author not found'; END IF;
  ELSIF _person IS NOT NULL THEN
    nm := trim(coalesce(_person->>'name','')); aff := nullif(left(trim(coalesce(_person->>'affiliation','')),300),'');
    em := nullif(left(trim(coalesce(_person->>'email','')),254),'');
    IF length(nm)=0 OR length(nm)>200 THEN RAISE EXCEPTION 'Presenter needs a name (max 200 characters)'; END IF;
    SELECT coalesce(max(author_order),0)+1 INTO nxt FROM public.abstract_authors WHERE abstract_id=_abstract_id;
    INSERT INTO public.abstract_authors(abstract_id,name,affiliation,email,is_presenting,author_order,is_substitute,on_behalf_of_name)
    VALUES (_abstract_id,nm,aff,em,true,nxt,true,orig);
  ELSE RAISE EXCEPTION 'Choose a presenter'; END IF;
END $$;
REVOKE EXECUTE ON FUNCTION public.set_presenter(uuid,uuid,jsonb) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.set_presenter(uuid,uuid,jsonb) TO authenticated;

CREATE OR REPLACE FUNCTION public.get_public_schedule_v3()
RETURNS TABLE(session_id text, kind text, slot_position integer, start_time text, end_time text, title text, presenter text, presenter_affiliation text, on_behalf_of text, authors jsonb, doi text, publication_slug text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
 SELECT s.session_id,s.kind,s.position,s.start_time,s.end_time,a.title,
  pr.name, pr.affiliation, CASE WHEN pr.is_substitute THEN pr.on_behalf_of_name END,
  (SELECT coalesce(jsonb_agg(jsonb_build_object('name',au.name,'affiliation',au.affiliation) ORDER BY au.author_order),'[]'::jsonb)
     FROM public.abstract_authors au WHERE au.abstract_id=a.id AND NOT au.is_substitute),
  p.doi, p.slug
 FROM public.schedule_slots s JOIN public.abstracts a ON a.id=s.abstract_id JOIN public.abstract_decisions d ON d.abstract_id=a.id
 LEFT JOIN LATERAL (SELECT au.name,au.affiliation,au.is_substitute,au.on_behalf_of_name FROM public.abstract_authors au WHERE au.abstract_id=a.id ORDER BY au.is_presenting DESC, au.author_order LIMIT 1) pr ON true
 LEFT JOIN LATERAL (SELECT x.doi,x.slug FROM public.abstract_publications x WHERE x.abstract_id=a.id AND x.environment='production' AND x.status='published' LIMIT 1) p ON true
 WHERE EXISTS (SELECT 1 FROM public.app_config c WHERE c.id=true AND c.schedule_published_at IS NOT NULL)
 AND a.status::text<>'withdrawn' AND d.decision='oral' AND d.confirmed_at IS NOT NULL AND s.kind='oral'
 ORDER BY s.session_id,s.position;
$$;
GRANT EXECUTE ON FUNCTION public.get_public_schedule_v3() TO anon, authenticated;