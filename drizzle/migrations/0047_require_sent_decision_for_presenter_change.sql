CREATE OR REPLACE FUNCTION public.set_presenter(_abstract_id uuid, _author_id uuid DEFAULT NULL::uuid, _person jsonb DEFAULT NULL::jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE is_admin boolean; allowed boolean; closes timestamptz; orig text; nm text; aff text; em text; nxt int;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not signed in'; END IF;
  is_admin := private.has_role(auth.uid(), 'admin');
  IF NOT EXISTS (SELECT 1 FROM public.abstract_decisions d JOIN public.abstracts a ON a.id=d.abstract_id
    WHERE d.abstract_id=_abstract_id AND d.decision='oral' AND d.confirmed_at IS NOT NULL
      AND (is_admin OR d.emailed_at IS NOT NULL) AND a.status::text<>'withdrawn') THEN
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
END $function$;