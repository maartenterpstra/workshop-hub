# Tick the anonymity check for all abstracts

Current state: 91 active abstracts, 89 already ticked as anonymity-checked. Two are not:
- #76 "Structured description of intended use in clinical prediction…"
- the EXAMPLE demo abstract (shown to reviewers only as a sample)

## Steps
1. Open the PDF of #76 and check for author names, affiliations, emails or acknowledgements that reveal identity.
2. If it is clean, tick it (set the anonymity-check date). If not, report what reveals the authors and leave it unticked.
3. Tick the EXAMPLE demo abstract as well (made-up content, no real authors).
4. Re-count to confirm all 91 are ticked.

## Technical details
- Data change only: `update abstracts set pdf_anon_checked_at = now() where status <> 'withdrawn' and pdf_anon_checked_at is null` (after the #76 check).
- No code changes; the checkbox on the committee page reads this column.
