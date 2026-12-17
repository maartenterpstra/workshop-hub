ALTER TABLE public.abstracts DROP CONSTRAINT IF EXISTS abstracts_no_poster;

UPDATE public.abstracts a SET status = 'accepted_poster'
FROM public.abstract_decisions d
WHERE d.abstract_id = a.id AND d.decision = 'poster' AND d.confirmed_at IS NOT NULL
  AND d.emailed_at IS NOT NULL AND a.status = 'submitted';