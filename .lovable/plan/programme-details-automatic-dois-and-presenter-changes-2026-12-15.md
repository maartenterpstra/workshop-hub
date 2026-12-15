# Programme details, automatic DOIs and presenter changes

## 1. Programme: richer talk entries (once the schedule is published)
- Each accepted talk shows its title, the presenter's name and the presenter's affiliation.
- If someone presents on behalf of the authors: "Jane Doe on behalf of John Smith (affiliation)".
- A "Details" expander per talk shows: full author list with affiliations, DOI link (when released), and a "Cite" box.
- Cite box: APA text plus downloads in BibTeX (.bib), RIS (.ris, for EndNote/Zotero/Mendeley) and CSL-JSON, with a copy button. The same downloads are added to each published abstract page.
- Nothing appears before the SOC publishes the schedule; scores, reviewers and emails never appear.

## 2. Automatic DOIs via Zenodo
- When an oral decision is confirmed, a Zenodo DOI draft is prepared automatically (one at a time, existing lock and environment rules kept).
- Score threshold, currently 3.5 average: abstracts not chosen as talks but scoring at or above it are proposed as "Online" in the SOC Decisions tab (badge + one-click "apply suggestion"); once confirmed, their DOI draft is prepared automatically and they are listed on the abstracts page.
- The threshold is stored as a setting editable by admins (default 3.5).
- Permanent release still needs the author's recorded CC BY 4.0 permission and the passed review deadline, as you decided earlier; the panel gets a "Release all ready" button for items that have permission.

## 3. Authors choose who presents
- In My Abstracts, the submitter or current presenting author of an oral abstract can choose another listed co-author, or enter a new person (name, affiliation, email) as presenter.
- The original presenting author is kept as "on behalf of".
- Allowed until a cutoff (proposed: 1 March 2027); admins can always change it. Admins are notified by email of each change (counts in the daily budget).
- The programme and DOI metadata use the updated presenter; already released DOIs are not overwritten.

## Technical details
- Schema: `abstract_authors` add nullable `on_behalf_of_name`; new `presenter_overrides` not needed—a substitute presenter is added as an author row flagged `is_presenting` with `is_substitute boolean default false`. `app_config.online_score_threshold numeric default 3.5`, `presenter_change_closes_at`.
- New RPC `set_presenter(_abstract_id, _author_id | new person jsonb)` security definer: caller must be submitter or presenting author, abstract has confirmed oral decision, before cutoff.
- `get_public_schedule_v3()` returns presenter, presenter_affiliation, on_behalf_of, authors jsonb (name+affiliation), doi, publication_slug; only oral, only after `schedule_published_at`.
- `_shared/publication.ts`: add `ris()` and `cslJson()` next to existing APA/BibTeX; tests in `tests/`.
- Auto-prepare: trigger on decision confirmation enqueues; `zenodo-publish` gains `action:'prepare_pending'` run from the admin panel load (no frequent cron), keeping one-at-a-time processing.
- Program.tsx uses an Accordion per talk; Abstracts.tsx gets the download buttons.

## Open question
- Should the 3.5 rule only suggest "Online" (SOC confirms), or set it automatically? The plan assumes suggestion.
