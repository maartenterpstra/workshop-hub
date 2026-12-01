CREATE TABLE public.review_drafts (
  assignment_id uuid PRIMARY KEY REFERENCES public.review_assignments(id) ON DELETE CASCADE,
  reviewer_id uuid NOT NULL,
  draft jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.review_drafts TO authenticated;
GRANT ALL ON public.review_drafts TO service_role;
ALTER TABLE public.review_drafts ENABLE ROW LEVEL SECURITY;
CREATE INDEX review_drafts_reviewer_idx ON public.review_drafts (reviewer_id);
CREATE POLICY "Reviewers read own drafts" ON public.review_drafts FOR SELECT TO authenticated
  USING (reviewer_id = (select auth.uid()));
CREATE POLICY "Reviewers insert own drafts" ON public.review_drafts FOR INSERT TO authenticated
  WITH CHECK (reviewer_id = (select auth.uid()) AND assignment_id IN (select id from public.review_assignments where reviewer_id = (select auth.uid())));
CREATE POLICY "Reviewers update own drafts" ON public.review_drafts FOR UPDATE TO authenticated
  USING (reviewer_id = (select auth.uid()))
  WITH CHECK (reviewer_id = (select auth.uid()) AND assignment_id IN (select id from public.review_assignments where reviewer_id = (select auth.uid())));
CREATE POLICY "Reviewers delete own drafts" ON public.review_drafts FOR DELETE TO authenticated
  USING (reviewer_id = (select auth.uid()));