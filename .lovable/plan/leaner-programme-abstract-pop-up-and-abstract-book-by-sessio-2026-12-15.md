# Leaner programme, abstract pop-up and abstract book by session

## What changes for visitors and the SOC

### 1. Programme: presenter only, with the time of each talk

- Each talk line shows time, title and one name: the presenter (the presenting author, else the first author; "X on behalf of Y" when a substitute presents) with their affiliation. This matches how the expert talk is shown.
- The full author list no longer appears by default. This applies to:
  - the Program page on the website,
  - the programme PDF (it gains the start and end time per talk; it already shows only the presenter),
  - the Word programme from the SOC page (author lists removed from talks and from the online section; DOI kept).

### 2. Website: toggle for all authors and affiliations

- Each talk gets an "Authors" toggle. Opened, it shows the authors on one line with superscript numbers, followed by a numbered list of affiliations.
- Identical affiliations are merged and numbered once, in order of first appearance. Small differences in capitals, spaces or trailing punctuation count as the same affiliation; an author with several affiliations separated by ";" gets several numbers.

```text
A. Jansen¹, B. Rossi¹,², C. Müller²
¹ UMC Utrecht, the Netherlands   ² Politecnico di Milano, Italy
```

- The same compact author line is used on the Abstracts page and in the pop-up.

### 3. Website: pop-up for the abstract

- Clicking a talk title on the Program page, or an item on the Abstracts page, opens a pop-up with: Oral or Online tag, session and time, presenter, authors with affiliations (as above), the abstract text, DOI, PDF link and "Cite this".
- The pop-up has its own address (`/abstracts/…`), so links, DOIs and search engines keep working.
- The abstract text and PDF are shown only for abstracts that have been released with the authors' permission, as agreed. Until then the pop-up shows title, presenter and authors with "Abstract available after publication".

### 4. Abstracts page: choose a session, pick abstracts, download a book

- Session chips at the top (All, S1 to S6, Invited talks) with the number of abstracts in each, plus the existing search.
- Every abstract carries a tag: Oral, Online or Invited.
- A tick box per abstract, with "Select all in this session" and "Clear".
- "Download abstract book (PDF)": contains the ticked abstracts, or everything in the current session when nothing is ticked. It has a cover, a contents list grouped by session with the Oral or Online tag and DOI, then the archived PDF of each abstract. A progress line shows while it is put together.
- The official abstract book with its own DOI, once you release it, stays listed at the top as a separate download.

## Limits to be aware of

- The Abstracts page and the pop-up text stay empty until abstracts are released; nothing in this plan releases anything or reserves a DOI.
- The public programme still appears only after the schedule is published.

## Technical details

- No database change. Talks come from `get_public_schedule_v3()` (already returns presenter, affiliation, on-behalf-of, authors, DOI, slug); abstract text comes from `get_published_abstracts()` matched by slug.
- New pure helper `src/lib/authorAffiliations.ts`: `groupAffiliations(authors)` returns authors with index lists and the unique affiliation list (normalised by case, whitespace and trailing punctuation; split on ";"). Used by a small `AuthorLine` component, by the Program page and by the Abstracts page.
- `src/pages/Program.tsx`: replace the "Details" block with the "Authors" toggle; title opens the pop-up (`AbstractDialog` component) with slot data plus the matching publication when present.
- `src/pages/Abstracts.tsx`: rewrite the list as session filter + tags + selection (filter and search kept in the URL); `/abstracts/:slug` opens the same `AbstractDialog` over the list instead of a separate page layout, keeping the Helmet metadata for the item.
- `src/lib/abstractBook.ts`: accept the chosen items and group the contents by session with tags; reuse from the public page (PDFs fetched from the Zenodo addresses already checked there). The admin panel keeps using it for the official book.
- `src/lib/programmeDoc.ts` and `src/lib/programPdf.ts`: drop author lists, show presenter only; PDF prints `start–end` per talk.
- Tests in `tests/`: affiliation grouping (merge, order, multiple affiliations, missing affiliation), programme model without author lists, abstract book contents order and tags.
- Checks: tests, build entry, Program and Abstracts pages in the browser with stubbed published data (nothing is published yet), and a regenerated Word example read back.

## Optional ideas

- A Word version of the public abstract book.
- Showing the abstract text on the programme before formal release, which would need a separate permission from authors.
