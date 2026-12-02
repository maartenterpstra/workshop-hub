ALTER TYPE public.abstract_status ADD VALUE IF NOT EXISTS 'accepted_online';
ALTER TABLE public.abstract_decisions DROP CONSTRAINT abstract_decisions_decision_check;
ALTER TABLE public.abstract_decisions DROP CONSTRAINT abstract_decisions_no_poster;
ALTER TABLE public.abstract_decisions DROP CONSTRAINT abstract_decisions_no_revise;
ALTER TABLE public.abstract_decisions ADD CONSTRAINT abstract_decisions_outcomes CHECK (decision IN ('oral','online','reject'));
CREATE TABLE public.abstract_publications (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 abstract_id uuid REFERENCES public.abstracts(id),
 source_key text NOT NULL,
 environment text NOT NULL DEFAULT 'sandbox' CHECK (environment IN ('sandbox','production')),
 kind text NOT NULL CHECK (kind IN ('oral','online','invited','book')),
 slug text NOT NULL,
 title text NOT NULL,
 creators jsonb NOT NULL DEFAULT '[]',
 abstract_text text NOT NULL DEFAULT '',
 session_name text,
 zenodo_id bigint,
 doi text,
 record_url text,
 pdf_url text,
 status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','preparing','ready','published','error')),
 rights_confirmed boolean NOT NULL DEFAULT false,
 community_id text,
 error text,
 prepared_at timestamptz,
 published_at timestamptz,
 created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE (source_key,environment), UNIQUE (slug,environment)
);
CREATE INDEX abstract_publications_abstract_id_idx ON public.abstract_publications(abstract_id);
GRANT SELECT ON public.abstract_publications TO authenticated;
GRANT ALL ON public.abstract_publications TO service_role;
ALTER TABLE public.abstract_publications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read publication workflow" ON public.abstract_publications FOR SELECT TO authenticated USING ((select private.has_role((select auth.uid()),'admin')));
CREATE FUNCTION public.get_published_abstracts() RETURNS TABLE(slug text, kind text, title text, creators jsonb, abstract_text text, session_name text, doi text, record_url text, pdf_url text, published_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT p.slug,p.kind,p.title,p.creators,p.abstract_text,p.session_name,p.doi,p.record_url,p.pdf_url,p.published_at
 FROM public.abstract_publications p WHERE p.environment='production' AND p.status='published'
 AND (p.abstract_id IS NULL OR EXISTS (SELECT 1 FROM public.abstract_decisions d JOIN public.abstracts a ON a.id=d.abstract_id WHERE d.abstract_id=p.abstract_id AND d.confirmed_at IS NOT NULL AND d.decision IN ('oral','online') AND a.status::text <> 'withdrawn')) ORDER BY p.kind,p.slug;
$$;
REVOKE ALL ON FUNCTION public.get_published_abstracts() FROM public;
GRANT EXECUTE ON FUNCTION public.get_published_abstracts() TO anon,authenticated,service_role;
COMMENT ON TABLE public.abstract_publications IS 'Public archival snapshots only after confirmed production publication; drafts and sandbox records remain admin-only. No reviewer data or emails.';