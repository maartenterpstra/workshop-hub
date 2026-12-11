# Decision emails: audit and merge per author

## Audit findings (current code)
- Anonymous: yes. Reviewers appear only as "Reviewer 1, 2…", with no names or emails.
- Average score per category: yes. Each of the 6 criteria is averaged to 1 decimal, plus an overall average and the number of reviewers.
- Written feedback: partly. The three feedback answers ("Where is the value?", "What could be done better?", "Tips") are included. The older "Comments for authors" field is not included. "Comments for SOC" is correctly left out.
- Only the main author: yes. The email goes to the first listed author who has an email address, or to the submitter if no author has one.
- Merging: NO. Each abstract sends its own email. Right now 93 abstracts would mean 93 emails to 87 people; 11 abstracts share a recipient with another abstract.

## Changes
1. Group the decision emails by recipient (the main author's address, compared without case). Someone with several abstracts gets one email with one section per abstract: title, decision (talk with session and time / online / rejected), committee note, average scores, anonymous feedback and DOI text.
2. If any of the abstracts is accepted, the subject line says so ("decisions on your 2 abstracts" when there are several).
3. Add "Comments for authors" to each reviewer's anonymous feedback block when it was filled in.
4. The budget counts one email per recipient. A merged email is sent only when the whole group fits the remaining budget, so one person never gets a partial set. Every abstract in a sent email is marked emailed, and one log line is written per abstract.
5. The preview (dry run) shows the number of emails versus abstracts and an example of a merged email.

## Technical details
- `supabase/functions/send-author-email/index.ts` `sendDecisions`: build per-abstract sections, then group by `firstAuthorEmail(...).toLowerCase()`; `decisionEmail` is split into `abstractSection()` + `wrapEmail(sections)`.
- Pure grouping/composition helpers go in `supabase/functions/_shared/decisionMail.ts`, with tests in `tests/decisionMail.test.ts`: two abstracts with the same first author become one email; different authors stay separate; no reviewer identities appear; averages stay correct.
- Self-decision skip (is_own_abstract_any) still applies per abstract before grouping.
- Redeploy the function; update the AGENTS.md decision-email rule ("one merged email per first author").
