# Decision email audit and automatic catch-up

## What the audit found

Checked today against the saved decisions, the app's email record and Resend.

- 93 abstracts have a confirmed decision. 91 were emailed on 16 December (18:25–18:27 UTC) in 85 emails; none is recorded as failed.
- 2 were never emailed: #71 (online poster, Svetlana Mishenina) and #83 (talk, Varsha Raveendran). The app's own limit for bulk mail is 85 emails per 24 hours, and exactly 85 went out, so these two were held back.
- Rita Simões (#13) did not get an email because decision emails go to the first author only. Hers went to Maaike Looijenga, although Rita submitted the abstract and is its presenter.
- The same applies to at least these people, who submitted or present but were not the recipient:
  - #21, #22 Denis Panizza
  - #25 Oscar Acosta
  - #36 Annette Schwarz
  - #55 Szabolcs David
  - #68 Marco Fusella
  - #79 Hongwei Bran Li
  - #88 Jan-Jakob Sonke
- For #3, #57–59 and #60 the right person was emailed, but at the address on the abstract rather than their sign-in address.
- Today at 12:28 UTC more than 200 emails with the subject "AIinRT2027: decisions sent, programme online — time to register" went out through Resend. They are not in the app's email record, so the app's limit did not count them. Of the first 200, 2 bounced and at least 2 were suppressed by Resend.
- Not yet checked: whether each of the 85 decision emails was actually delivered. They sit behind the announcement in Resend's list.
- The 10 physical-poster abstracts still carry the status "submitted" after their email, unlike talks and online posters. The programme shows them correctly and authors could respond, but the cause is not confirmed.

## What will be built

1. Finish the delivery check: read the remaining Resend pages for 16 December and list every decision email that bounced or was suppressed.
2. Decision emails also go to the submitter and the presenting author when their address differs from the first author's. Same content, one email per person, merged when a person has several abstracts.
3. An automatic catch-up that runs every hour and sends what is missing:
   - decisions never emailed (#71, #83);
   - copies for submitters and presenters who have not received one (about 11 emails, exact list computed from the data);
   - decision emails Resend reports as bounced are listed for you, not resent automatically.
4. The catch-up stops as soon as Resend refuses an email for quota reasons, leaves the rest pending and tries again the next hour. Nothing is marked as sent unless Resend accepted it.
5. Nobody receives the same decision twice: each person is checked against the email record per abstract.
6. The Decisions screen shows how many decision emails are still pending and when the last attempt ran.
7. Find why physical posters kept the status "submitted" and correct it for the 10 affected abstracts if it is a fault.

## Not changed

- Decisions, scores, schedule, author responses and publication dates.
- Rejected, withdrawn and unconfirmed abstracts get no new mail beyond a missing copy of their own decision.
- The own-abstract rule: abstracts decided or confirmed by one of their authors stay excluded.

## Technical details

- `send-author-email`: new recipient rule in `_shared/decisionMail.ts` (first author, submitter account email, presenting authors; deduplicated, lowercase). Pending = confirmed decision with no `email_log` row of kind `decision` and status `sent` for that abstract and address.
- New mode callable by a scheduled job with the cron secret (no user session); `sent_by` stays null; the own-abstract check uses `decided_by` and `confirmed_by`.
- Hourly schedule through the database scheduler; the job is a no-op when nothing is pending.
- Resend 429 or quota responses end the run without logging per-recipient failures.
- `sentLast24h` counts one row per abstract, so merged emails are over-counted (91 rows for 85 emails); count distinct recipient and subject instead.
- Emails sent outside the app (today's announcement) stay invisible to the app's limit; Resend's own refusal is the safeguard.
- Tests in `tests/` for the recipient rule, the pending calculation and the no-duplicate rule.
- Update the AGENTS.md rule "decision emails go to the first author only" and the publication-permission memory.

## Verification

- Dry run of the catch-up listing recipients before the schedule is switched on; compare with the list above.
- After the first successful run: every confirmed decision has a sent record for first author, submitter and presenter; Rita Simões included.
- Unit tests and build pass.
