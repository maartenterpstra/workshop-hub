# Direct automatic email replies to Matteo

## Outcome

Future automatic workshop emails keep `AIinRT2027 <abstracts@aiinrt.org>` as the sender and direct replies to `M.Maspero@umcutrecht.nl`.

This does not repair direct mail to `abstracts@aiinrt.org`, change previously delivered messages, or resend any notifications.

## Confirmed current state

- Maarten’s Resend connection is linked to this project. Its `aiinrt.org` domain is verified for sending; Resend receiving is disabled.
- Decision messages, submission confirmations, mailbox verification messages, newsletter welcomes, reviewer invitations and reviewer reminders currently omit a reply address.
- Manually composed author messages already use the sending admin’s email when available.
- Committee messages already direct replies to Matteo and retain their existing CC rule.
- Public mail records could not be independently checked, so the existence of a mailbox hosted elsewhere remains unconfirmed.

## Implementation

1. Define a shared default reply address for workshop email: `M.Maspero@umcutrecht.nl`.
2. Add that reply address to all automatic email requests listed above, including decision catch-up sends.
3. Preserve the sending admin’s reply address on manually composed author messages; use Matteo’s address only as the fallback when the admin email is absent. Keep committee recipients, CC, sender attribution and attachments unchanged.
4. Leave recipient selection, email limits, catch-up timing, duplicate prevention, consent rules and email content unchanged. Do not alter DNS, enable receiving, resend past messages or change sign-in/password-reset emails as part of this fix.
5. Deploy the affected email functions and verify the reply-address payloads with tests. A real delivery/reply check requires a separately approved test email to Matteo; otherwise report that end-to-end inbox receipt has not been checked.

## Technical details

- Put the default address in `supabase/functions/_shared/` and use Resend’s `reply_to` field in the outbound payloads.
- Update `send-author-email`, `send-confirmation-email`, `verify-mailbox`, `newsletter`, `notify-reviewers` and `invite-reviewers`. Confirm `send-soc-email` already points to the same mailbox without changing its behaviour.
- Add small tests in `tests/` for the automatic default, manual override and missing-admin fallback. Check each sending path includes the intended reply setting without sending real notifications during tests.
- Run `bun test tests/`, check the current build report, and deploy changed functions. Record the shared reply-address decision in `AGENTS.md`.

## Acceptance criteria

- Every newly sent automatic workshop email has Matteo’s UMC mailbox as its reply destination.
- Manually composed author messages still allow replies to their sending admin.
- No notifications are resent and no recipients, quota rules or schedules change.
- The completion report clearly distinguishes future replies from direct mail to the unrepaired abstracts address and replies to older messages.