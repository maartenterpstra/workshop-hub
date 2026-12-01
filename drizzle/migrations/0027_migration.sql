CREATE TABLE public.soc_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  email text NOT NULL UNIQUE,
  sessions text[] NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.soc_members TO authenticated;
GRANT ALL ON public.soc_members TO service_role;
ALTER TABLE public.soc_members ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins manage SOC members" ON public.soc_members FOR ALL TO authenticated
  USING ((select private.has_role((select auth.uid()), 'admin'::app_role))) WITH CHECK ((select private.has_role((select auth.uid()), 'admin'::app_role)));
INSERT INTO public.soc_members (name, email, sessions) VALUES
 ('Stine Korreman','stine.korreman@clin.au.dk','{S1}'),
 ('Mauricio Reyes','mauricio.reyes3@unibe.ch','{S1}'),
 ('Eliana Vasquez Osorio','eliana.vasquezosorio@manchester.ac.uk','{S1}'),
 ('Christian Jamtheim Gustafsson','christian.jamtheimgustafsson@skane.se','{S2}'),
 ('Jan Jakob Sonke','j.sonke@nki.nl','{S2}'),
 ('Ana Barragán-Montero','ana.barragan@uclouvain.be','{S3}'),
 ('Javier Pascau','jpascau@ing.uc3m.es','{S3}'),
 ('Maarten Terpstra','m.l.terpstra-5@umcutrecht.nl','{S3,S4}'),
 ('Steve Jiang','steve.jiang@utsouthwestern.edu','{S4}'),
 ('Guillaume Landry','guillaume.landry@med.uni-muenchen.de','{S4}'),
 ('Claudio Fiorino','fiorino.claudio@hsr.it','{S5}'),
 ('Peter van Ooijen','p.m.a.van.ooijen@umcg.nl','{S5}'),
 ('Wouter van Elmpt','wouter.vanelmpt@maastro.nl','{S6}'),
 ('Nico (C.A.T.) van den Berg','c.a.t.vandenberg@umcutrecht.nl','{S6}'),
 ('Barbara Knäusl','barbara.knaeusl@meduniwien.ac.at','{S6}'),
 ('Marry van den Heuvel-Eibrink','m.m.vandenheuvel-eibrink@prinsesmaximacentrum.nl','{}'),
 ('Geert Janssens','g.o.r.janssens@umcutrecht.nl','{}'),
 ('Matteo Maspero','m.maspero@umcutrecht.nl','{}');
CREATE POLICY "Admins upload SOC files" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'soc-files' AND (select private.has_role((select auth.uid()), 'admin'::app_role)));
CREATE POLICY "Admins read SOC files" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'soc-files' AND (select private.has_role((select auth.uid()), 'admin'::app_role)));