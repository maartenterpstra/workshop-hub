# Programme, posters and publication timeline

## Confirmed behaviour

- Keep each accepted talk in its timed session with its time, title, presenter and presenter affiliation. The website retains its full-author toggle; the public PDF keeps the concise presenter-only talk format.
- List **physical posters and online posters separately, grouped by S1–S6**, on both Program and the downloadable programme PDF. Every poster entry shows its title and complete ordered author list with affiliations; substitute presenter rows are not credited as authors.
- Programme titles and author lists may be visible once the programme is published, independently of abstract consent. Abstract text and the author PDF require explicit permission.
- Authors still respond by **15 January 2027, 23:59 Amsterdam time**. From **16 January 2027, 00:00 Amsterdam time**, consented abstracts appear as text and as the original author PDF with figures.
- DOI links and permanent DOI release open from **3 April 2027, 00:00 Amsterdam time**. Reserved DOIs remain hidden from the public before then; permanent release still requires explicit admin confirmation rather than happening automatically.
- Make this sequence visible on Home, Program, Abstracts and My Abstracts, in the programme downloads, and in the admin publication panel.

Current baseline confirmed from the project and live data: the schedule is published; there are 31 confirmed talks, 10 physical posters and 36 online posters; no author responses have been recorded; no production DOI records have been published. The public PDF currently includes talk presenters but no poster sections. The website lists only released physical posters and merely links elsewhere for online posters.

## 1. Programme page

- Extend the public programme data to return confirmed, non-withdrawn talks, physical posters and online posters after `schedule_published_at`, without exposing scores, reviewer details, author emails, decisions still in draft, or unreleased abstract text.
- Keep talks in the existing timetable and preserve saved slot order, presenter substitution wording and the shifted-session timetable.
- Add two distinct poster sections below the timetable. Within each section, show session subheadings in S1–S6 order and posters in a stable title order, with counts and the existing explanation of physical-poster attendance and online-poster discussion PCs.
- Render all poster authors through the existing numbered-affiliation formatting so repeated affiliations appear only once. Retain author order and multiple affiliations per person.
- Let a poster open its abstract only when that abstract is publicly released and consented. Otherwise show the release timing rather than abstract text or a PDF link.

## 2. Downloadable programme PDF and Word export

- Preserve the existing talk time, title and presenter lines in the PDF, adding presenter affiliation where available so they match the website and Word model.
- Add full **Physical posters** and **Online posters** sections to the public PDF, grouped per session, with every author and affiliation. Include the same information in the existing SOC Word programme so the two programme exports do not disagree.
- Use flowing layout helpers with measured heights and page breaks so long author lists and poster sections do not run off a page; retain the logo, timetable, page numbers and existing visual identity.
- Add a short publication note to the downloads: consented abstracts and author PDFs appear after 15 January; DOI links become available after 2 April. Public downloads must not reveal reserved DOIs early.

## 3. Abstract and author-PDF release after 15 January

- Replace the current all-or-nothing dependence on published DOI records with a staged public-abstract read: confirmed accepted talks and both poster formats become eligible only after the abstract-release timestamp and only with current explicit publication consent.
- Read the live accepted abstract, its current session and ordered non-substitute authors so an item is not hidden merely because an administrator has not prepared a DOI draft. Exclude withdrawn, rejected, unconfirmed, demo and non-consented work.
- Add a guarded public file-delivery function for the original author PDF. It must resolve the public abstract identifier, recheck acceptance, consent, non-withdrawal and the release timestamp on every request, then stream only that abstract’s PDF from the private bucket. It must not accept arbitrary storage paths or expose any other file.
- Update Abstracts and abstract pop-ups to show the text and a working **Author PDF with figures** action after the January release. The generated abstract book includes only consented, released abstracts; omit DOI lines while DOIs are not yet public.
- Keep invited-talk and official-book archival records private until their actual release; do not treat sandbox records as public.

## 4. DOI release after 2 April

- Add separate database settings for abstract/PDF visibility and DOI availability instead of reusing the December review deadline. Expose the three public timeline milestones—author response deadline, abstract/PDF release and DOI release—through one safe public timeline read.
- Make public programme and abstract queries return DOI, Zenodo and citation-DOI fields only after the DOI timestamp and only for genuinely published production records. Before then, show “DOI available after 2 April 2027”; after then, unpublished items still show that their DOI is pending rather than inventing a link.
- Change the Zenodo publish action to require the new DOI-release timestamp, explicit rights, an accepted decision and admin confirmation. DOI draft preparation may remain available to admins earlier, but public release cannot be triggered early.
- Update abstract metadata, citation exports and pop-up buttons to omit null DOI, Zenodo and archived-PDF fields cleanly. Keep internal SOC reserved-DOI exports confidential and unchanged in purpose.

## 5. Clear timeline wording

Use the same concise sequence everywhere:

1. **By 15 January 2027:** authors confirm attendance and give abstract-publication permission.
2. **After 15 January 2027:** permitted abstracts and author PDFs with figures become available online.
3. **1–2 April 2027:** AIinRT2027 takes place in Utrecht.
4. **After 2 April 2027:** DOI links and permanent archived citations become available.

Add the two new public milestones to the Home timeline, a compact notice on Program and Abstracts, the author instructions on My Abstracts, and the admin release explanation. Use exact Amsterdam-time timestamps in detailed views where needed, avoiding the ambiguous phrase “after publication.”

## Technical details

- Add a migration for the two release timestamps and narrowly scoped security-definer public reads. Keep existing role policies and private storage policies intact; grant anonymous callers only the explicitly public programme, timeline and released-abstract functions.
- Introduce a public programme RPC for all three accepted formats while leaving the existing talk-only RPC available for compatibility during the UI migration.
- Extend the public TypeScript models for poster/online entries and nullable publication fields. Update `Program.tsx`, `programPdf.ts`, `programmeDoc.ts`, `Abstracts.tsx`, `AbstractDialog.tsx`, `abstractBook.ts`, `usePublishedAbstracts.ts` and the publication admin controls together.
- Reuse `AuthorLine`/`groupAffiliations` on the web and the same grouping rules in PDF/Word rendering. Do not change scoring, SOC decisions, thresholds, schedule slots or presenter-delegation rules.
- Record the new release and programme rules in project documentation and memory.

## Verification

- Unit-test programme grouping, complete author order, merged affiliations, substitute exclusion and both poster formats; test the PDF/Word output for talk presenters and every poster section.
- Test the exact boundaries: before 15 January, consented text/PDF after 15 January, non-consented work always hidden, DOI fields hidden before 3 April, and DOI fields shown afterwards only for published production records.
- Test the public file endpoint with a permitted PDF, a non-consented abstract, a withdrawn abstract, an unknown identifier and an attempted arbitrary storage path.
- Test that permanent DOI publication is rejected before 3 April and still requires confirmation afterwards. Use sandbox only; create no permanent DOI records.
- Run the full test suite and build checks. On desktop and mobile, check the published programme, poster sections, abstract pop-ups and timeline; download and inspect the real PDF for content and page overflow.
- Do not alter confirmed decisions, submit author responses, release production publications or send emails during implementation.
