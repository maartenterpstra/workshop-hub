# Add session chairs to the programme

## Content and display

- Add the confirmed two-chair list to the shared programme content in `src/data/program.ts`, with a reusable chair type containing `name` and `affiliation` and a `chairs` array on each S1–S6 session row.
- Use these public programme details:
  - **S1:** Stine Korreman — Aarhus University / DCPT; Mauricio Reyes — ARTORG / University of Bern.
  - **S2:** Christian Jamtheim Gustafsson — Skåne University Hospital and Lund University, Sweden; Jan-Jakob Sonke — Netherlands Cancer Institute.
  - **S3:** Ana Barragán-Montero — UCLouvain, Belgium; Javier Pascau — U. Carlos III, Madrid.
  - **S4:** Eliana Vasquez Osorio — University of Manchester; Maarten Terpstra — UMC Utrecht.
  - **S5:** Claudio Fiorino — San Raffaele, Milano; Peter van Ooijen — UMC Groningen.
  - **S6:** Wouter van Elmpt — Maastro, The Netherlands; Nico van den Berg — UMC Utrecht.
- Show a clearly labelled **Chairs** line in each session header on the Program page. Keep names and affiliations together, with compact wrapping on narrow screens.
- Carry the same chair details into the downloadable programme PDF and the SOC Word programme, so all three programme formats agree.
- Leave talk times, score-based talk order, author toggles, abstract pop-ups, online abstracts and citation controls unchanged. Do not change SOC memberships, reviewer assignments or email recipients; this request only changes public programme content and exports.

## Technical changes

- Extend the session-row types and the pure Word programme model to retain chairs through `shiftedProgramme()` rather than maintaining separate chair lists in individual renderers.
- Update `src/pages/Program.tsx`, `src/lib/programPdf.ts` and `src/lib/programmeDoc.ts` to render the shared values.
- In the PDF, include chair-line heights in the session-box calculation and preserve the existing photo-free, one-page-per-day layout.
- Add focused tests confirming the exact two-chair mapping and nonempty affiliations for all six sessions, preservation through timetable shifting, and inclusion in the Word programme model.

## Verification

- Run `bun test tests/` and check the latest application build result.
- Check the Program page at desktop and narrow widths for readable names, affiliations and wrapping.
- Generate the PDF and Word programme and verify that every session lists the correct two chairs with affiliations; confirm that the PDF still has one page per day and no talk times or ordering changed.
