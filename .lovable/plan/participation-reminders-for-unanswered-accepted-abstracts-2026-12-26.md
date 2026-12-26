# Participation reminders for unanswered accepted abstracts

## Current state

- The response form records attendance and abstract-only CC BY 4.0 permission through `respond_to_decision()`; a response can be “attending” or “not attending.”
- Only the submitting account or a verified first author can submit the response; admins can record or correct one.
- The Decisions screen already counts accepted, officially emailed abstracts with and without responses.
- There is no participation-reminder sender or reminder email type. `send-author-email` already provides admin-only sending, merged decision recipients, email logging, daily quota handling and quota-refusal recovery.
- As checked on 26 December 2026, 77 accepted abstracts have official emailed decisions: 34 have responses and 43 are unanswered (13 talks, 3 physical posters, 27 online posters).

## Admin controls

- Add an admin-only **Preview participation reminders** action beside the response summary on the Decisions screen.
- Show the number of unanswered abstracts and reminder emails, recipients with their abstract numbers, the remaining email allowance and a sample message before anything is sent.
- Require explicit confirmation in the preview dialog. After sending, report sent, failed and quota-held emails and refresh the response/reminder status.
- Show the latest reminder attempt and make clear that a reminder is not a response. Keep this manual; add no automatic reminder schedule.

## Recipient and message rules

- Target only confirmed, officially emailed accepted decisions (`oral`, `poster`, `online`) on non-withdrawn abstracts with no `abstract_decision_responses` row.
- Treat either attendance answer as confirmed: once a response exists, nobody receives another reminder for that abstract. Exclude rejected, withdrawn and not-yet-emailed decisions.
- Use the existing decision recipients: first author, submitting account and presenting author, deduplicated case-insensitively. Merge one email per recipient across all their currently unanswered abstracts.
- Suppress a repeat reminder to the same recipient for 24 hours after a successful reminder; after that, an admin may deliberately send another. Recalculate responses immediately before every preview and send.
- Address each recipient by name where known. For presenting-author copies, explain that the submitting author or verified first author can submit the response.
- Use a clear subject such as **AIinRT2027 reminder: confirm participation by 15 January**. List each outstanding abstract’s number, title and accepted format, link to `https://aiinrt.org/my-abstracts`, and state the 15 January 2027, 23:59 Amsterdam deadline.
- Ask for both attendance and abstract-only CC BY 4.0 publication permission. Retain the existing consequences: a talk or physical poster without a presenter becomes an online poster; online-poster authors must still answer whether they expect to attend and use a discussion PC.
- Do not include reviewer scores, reviewer feedback, award nominations or DOI publication material. Keep the existing sender and Matteo’s UMC reply destination.

## Technical implementation

- Extend `supabase/functions/send-author-email/index.ts` with an admin-only `mode: "response-reminder"` supporting status, dry run and confirmed sending. The existing cron path must remain decision-catch-up only and must never send these reminders.
- Add small shared reminder-selection and message helpers, reusing `decisionRecipients`, `groupByRecipient`, `emailReplyTo`, `remainingBudget` and `sentLast24h` rather than duplicating those rules.
- Record reminder attempts in `email_log` with `kind: "response_reminder"`, including per-abstract rows for merged emails. Use those rows for 24-hour duplicate suppression and last-attempt reporting; no schema change is needed because `email_log.kind` has no restricting check constraint.
- Apply the shared daily email allowance. On a 429 quota refusal, stop the run, log the refusal and leave the remaining reminders pending; never mark a response or decision as changed because a reminder was sent.
- Keep all existing decision-email behavior unchanged, including its hourly catch-up and one-per-recipient decision delivery.

## Verification

- Add focused tests proving that unanswered accepted abstracts are selected, either attendance answer excludes an abstract, rejected/withdrawn/unemailed work is excluded, recipients merge across abstracts, presenter copies are worded correctly, and 24-hour suppression and quota handling work.
- Run the complete test suite and application build checks.
- Deploy the changed email function and exercise only status/dry-run paths against live data; send no real reminders during verification.
- In the admin browser view, verify the preview, recipient/abstract counts, sample wording, confirmation controls and phone layout. Test sending with mocked email delivery rather than the live email service.
- Update the project’s technical rule for decision emails to include this reminder path and record the verified result in the roadmap.
