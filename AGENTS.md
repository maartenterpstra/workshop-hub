# Project rules

- SOC decisions live in abstract_decisions (draft → confirmed → emailed); the public programme reads accepted talks only via get_public_schedule_v2() once app_config.schedule_published_at is set — keeps unpublished decisions and scores private.
- Unit tests live in tests/ and run with `bun test tests/` — keeps bun:test types out of the app typecheck.
- Reviewer emails after panel confirmation go through the notify-reviewers function (admin-only, dry-run preview, one send per subject per reviewer per 24h, shared daily budget) — invite-reviewers only targets reviewers who never signed in.
- Abstract status, SOC decisions and schedule slots are admin-only (SOC may also edit slots), and nobody acts on an abstract they submitted or are listed on by email (private.is_own_abstract in RLS + trg_guard_abstract_status; decision emails skip such abstracts) — the other admin decides, so no one accepts their own work.
- Abstract PDFs are shown in PdfViewerDialog by drawing pages with pdfjs-dist onto canvases, not an iframe — browsers often block built-in PDF viewers inside embedded frames.
- Reviewers are never assigned to abstracts they submitted or are listed on by email: enforced by trg_guard_reviewer_not_author, with unconfirmed conflicts auto-swapped when authors are saved — the panel stays independent.
- SOC emails go only to addresses in soc_members via the admin-only send-soc-email function, always CC m.maspero@umcutrecht.nl, attachments from the private soc-files bucket via signed links — keeps committee mail separate from author mail and the shared budget.
- Unsubmitted reviewer answers autosave to review_drafts (own rows only) and are deleted on submit; drafts never count as reviews — SOC scores and exports read only reviews. Review page reloads on user id change only, so session refreshes on tab focus don't wipe typing.
- Test/backup accounts in private.backup_reviewers keep the reviewer role but are skipped by automatic reviewer assignment and replacement; admins may still pick them by hand — keeps test accounts off real panels.
- SOC decisions are oral, online or rejected, with no author revision round; decision emails go to the first author only (lowest author_order with an email, else the submitter) and include per-criterion average scores and bundled anonymous feedback, so the decision emails fit the daily email budget.

- Publication snapshots live in abstract_publications; only explicitly released production records are public through get_published_abstracts, and only oral decisions enter get_public_schedule_v2. Draft and sandbox metadata must never leak reviewer identities, scores or emails.
- Zenodo actions process one record at a time with per-environment identifiers, a preparation lock and stored deposit IDs; permanent release requires explicit rights confirmation and a passed review deadline. PDFs and version-specific DOIs are archival; published records are not overwritten.
