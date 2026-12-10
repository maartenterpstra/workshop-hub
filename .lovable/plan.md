# Sort SOC decisions per session

## Goal
In the SOC page, "Decisions, schedule & notifications" → Decisions tab, show abstracts grouped by session, ranked by average score, so the SOC can quickly choose the talks to keep, which go online (DOI only) and which to reject.

## What changes
- The single list sorted by score becomes one block per session (S1 … S6), in session order, plus a "No session" block at the end if needed.
- Inside each block, abstracts are ranked by average score (highest first), with a rank number (#1, #2, …).
- The first 5 in each session get a subtle "Top 5" mark and a dividing line after rank 5, so the cut-off is visible. This is only a guide; the SOC can still accept more than 5 as talks.
- Each session header shows a live tally: talks / online / rejected / undecided, and a warning when more than 5 talks are chosen (same rule as the schedule).
- Moving an abstract to another session moves it into that session's block straight away and re-ranks it.
- Fix a small mix-up: the "Avg" and "Session" column headers are currently swapped relative to the cells.

## Not changed
Who may decide (admins only, never on own abstracts), confirming, schedule, emails and DOI steps stay as they are.

## Technical details
- `src/components/SocDecisionsWorkflow.tsx`: group `active` by `topicOf.get(a.id)?.topic_id` in `topics` display order; sort each group by `avgScore` desc (nulls last, then abstract title); render a header row per group with counts from `decisions`; mark index < `PAPERS_PER_SESSION`.
- Pure helper `groupBySession` in `src/lib/` with a small test in `tests/` (ranking order, nulls last, top-5 cut-off).
