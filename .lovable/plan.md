# Decision emails: no revision round, first author gets feedback and scores

## What changes for the SOC
- Remove the "Revise" decision and the "Revision deadline (Amsterdam)" field from the SOC page. The only choices left are **Accept (talk)** and **Reject**.
- The review deadline stays 15 December 2026, 12:00 Amsterdam time. Decision emails can only be sent after that.

## What the first author receives
- One email per abstract, sent **only to the first author**: the author listed first, or the submitting account if no author has an email. Co-authors get no email.
- The email contains:
  - the decision (accepted talk with session and time, or not accepted)
  - the optional note from the committee
  - the **average score per criterion** over all reviewers who submitted (novelty, technical quality, methods, reproducibility, relevance, fit to session), plus the overall average and how many reviewers scored it
  - all reviewer feedback bundled and anonymous ("Reviewer 1, 2, …")
- The author can also see the decision on their My Abstracts page, as now. The page will no longer show any "revise before…" text.

## Email budget
- Emails are already one per abstract, so this change doesn't lower the count: about 93 emails for 93 abstracts. The extra copies to co-authors that this removes went in the same message, so they never used up extra sends.
- The daily cap allows about 85 bulk emails, so the last few go out the next day. The dry-run preview shows how many will be sent now and how many wait. Nothing is sent without your confirmation.

## Technical details
- `supabase/functions/send-author-email`, decision mode:
  - recipient = email of `abstract_authors` with the lowest `author_order` that has a valid email, otherwise the submitter's email
  - drop the `revise` branch and `revision_due_at`
  - average each score column over the `reviews` rows of non-declined assignments, rounded to one decimal place
  - the dry run shows a sample email and the recipient count
- `src/components/SocDecisionsWorkflow.tsx`: drop `revise` from the decision options and remove the deadline input. Confirming a decision no longer writes `revision_due_at`.
- `src/pages/MyAbstracts.tsx` and `src/pages/Submit.tsx`: remove the revision-window logic and "Revise abstract" button. Leave the database column in place, marked as deprecated.
- Add a small test in `tests/` for choosing the first author and for the average-score calculation.
- Update the AGENTS.md rule: decision emails go to the first author only, with averaged scores and bundled feedback, and there is no revision round.
