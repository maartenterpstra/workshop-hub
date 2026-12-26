# Participation reminders (26 Dec 2026)
- [x] Add admin-previewed, manually confirmed participation reminders for unanswered accepted abstracts; either attendance answer excludes an abstract.
- [x] Merge recipients across abstracts, suppress duplicate reminders for 24 hours, use the shared email budget and stop on quota refusal without changing decisions.
- [x] Deployed send-author-email; live status/dry run found 47 emails for 43 unanswered abstracts with 85 sends available. No real reminders sent; no response_reminder log rows created.
- [x] 167 tests pass, build OK; desktop/phone browser preview and mocked confirmation pass.

# Automatic email replies
- [x] Set Matteo’s UMC mailbox for automatic replies; preserve manual sender overrides and committee CC.
- [x] Reply-setting tests and the full suite pass; build OK. Deployed all six affected email functions. No emails resent or test email sent; actual inbox receipt remains untested without separate approval.

# Author order correction — abstract #25
- [x] Swapped Oscar Acosta and Santiago Osorio-Botero only; transaction verified every other author field unchanged. Oscar remains presenter.
- [x] Refreshed the unpublished sandbox archive through the existing preparation flow and verified its metadata; browser confirms public programme order. Uploaded PDF is blinded, contains neither name, and was left unchanged. No emails or permanent publication.

# Manuel email correction
- [x] Corrected and verified the existing sign-in, profile and author email for abstract #87; ownership, author role and presenter status retained. Removed the temporary correction operation. Manuel’s actual sign-in remains untested.

# Homepage decisions delivered
- [x] Mark decisions completed in the Home timeline and replace the upcoming-decision notice with delivery confirmation and the 15 January response deadline.
- [x] Desktop/mobile checks confirm delivery notice, response deadline, completed timeline and unchanged programme link; build passes.

# Programme availability disclaimer and Home announcement
- [x] Announce the full programme is live on Home with a direct link.
- [x] Add the presenting-author availability disclaimer until 15 January 2027 to Program, PDF and Word; replace public final labels.
- [x] Desktop/mobile Home and Program checks, actual PDF download and rendered notice, generated Word notice, 146 tests and build pass. Corrected PDF notice wrapping.

# Programme posters and publication timeline
- [x] Show 31 talks with presenters, 10 physical posters and 36 online posters per session with full affiliations on Program, PDF and Word.
- [x] Gate consented abstract text and author PDFs after 15 January; gate DOI links and permanent release after 2 April. A successful public-PDF check awaits the January opening; early access and invalid paths are refused.
- [x] Add timeline wording and 146 passing tests; real PDF/Word downloads, desktop/mobile views and the closed admin release control verified without emails or permanent releases.

# Outstanding Presentation Award
- [x] Derive per-session accepted-talk nominees and show SOC tags.
- [x] Add nominee wording to decision emails and dry runs without changing recipients.
- [x] All 144 tests and application checks pass; six live SOC tags verified at desktop/phone sizes, admin dry run changed no decisions or email logs, and nominee preview checked with fixtures. Real nominee preview waits for confirmed decisions; none were confirmed or emailed during testing.

# Talks, physical posters, online posters and author responses
- [x] Add both editable poster thresholds and reclassify the approved unconfirmed drafts: 31 talks, 10 physical posters, 36 online posters, 16 rejections.
- [x] Add the official-email-gated attendance and abstract-only CC BY 4.0 response, 15 January deadline, non-attendance conversion and admin corrections.
- [x] Consistent SOC, email, publication, programme and export labels; 127 unit tests, real downloads, desktop/mobile browser checks and admin dry runs pass. No emails sent and no permanent DOIs released.

# Publication workflow
- [x] Oral / online / rejected decisions and safe public publication records.
- [x] Zenodo preparation, DOI reservation and guarded publication; private sandbox DOI prepared and read back through SOC UI.
- [x] Public abstract pages, citations and programme links; unpublished records stay hidden.
- [x] Invited talk records and DOI-stamped abstract-book generation.
- [x] First-author decision emails with DOI links; tests and signed-in preparation verification.
- [ ] Permanent release / full public book verification waits for explicit permission per item and the 3 April release opening; optional Zenodo community identifier must be supplied if community grouping is wanted.

# Equal-weight SOC Excel export
- [x] Remove separate weighted averages; keep equal-category and equal-reviewer averages.
- [x] Replace weighting notes and preserve decision/DOI column alignment.
- [x] All 105 tests pass, including Excel serialization/read-back; application build passes. Live SOC download was not exercised.

# Late review reassignment
- [x] Add assignment-scoped review exceptions until 15 December, 22:00 Amsterdam.
- [x] Redistribute unfinished reviews to Musti, Attila and Maarten; retain Test assignments and record history.
- [x] Show exception permissions in the reviewer dashboard and verify rules and final counts; Test browser controls checked, other accounts and admin screens not checked with their sign-ins.

# Free SOC category reassignment
- [x] Keep any-category selection independent of decision confirmation.
- [x] Handle moves to the author’s second choice and preserve the original category.
- [x] Run all 82 tests and verify the SOC control with Matteo’s admin sign-in; confirmed decision and saves simulated, no real categories or decisions changed.

# Sixth talk, decisions in Excel, Word programme
- [x] Allow a sixth talk in up to two sessions; shift later items 12 min, cut Awards & closing, day 2 ends at 17:00.
- [x] Add provisional decision, status, note and DOI to the Excel export, with per-session counts.
- [x] Add "Download programme (Word)" on the SOC page.
- [ ] Real provisional DOIs: appear after an admin confirms decisions and prepares the DOI drafts in the publication tab.

# Leaner programme, abstract pop-up, abstract book by session
- [x] Presenter only with talk times on the Program page, programme PDF and Word programme.
- [x] "Authors" toggle with superscript affiliations; abstract pop-up on Program and Abstracts pages.
- [x] Abstracts page: session filter, Oral/Online tags, selection and abstract book download (download of real archived PDFs not tried: nothing is published yet).

# Session chairs in the programme
- [x] Add the confirmed two chairs and affiliations to S1–S6 on the website, PDF and Word programme.
- [x] All 108 tests pass; desktop/mobile display, Word content and a 31-talk, one-page-per-day PDF verified without timetable changes.

## Decision email catch-up (17 Dec 2026)
- [x] Delivery check: all 85 decision emails of 16 Dec delivered
- [x] Decisions also go to submitter and presenting author
- [x] Hourly automatic catch-up (16 emails pending, first possible after 18:27 UTC on 17 Dec)
- [x] Pending decision emails shown on the Decisions screen
- [x] Physical posters can be marked accepted; 10 corrected
- [ ] Confirm after the first run that nothing is pending any more
