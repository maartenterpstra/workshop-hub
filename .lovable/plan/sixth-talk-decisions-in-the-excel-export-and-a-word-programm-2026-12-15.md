# Sixth talk, decisions in the Excel export, and a Word programme

## Where things stand

- All 93 abstracts have a provisional decision. Five sessions have five talks; Implementation, QA & Ethics (S6) has six.
- Every session is exactly full today: 30 min expert talk + 5 talks of 12 min = 90 min. A sixth talk is currently flagged "over capacity" and blocks publishing the schedule.
- No DOI has been reserved for any abstract yet; only one test record for an invited talk exists.

## 1. Sixth talk in one or two sessions

- A session may hold six talks. It then runs 12 minutes longer, and every later item that day starts 12 minutes later. Talks stay 12 minutes and breaks keep their length.
- Fixed end of day: on day 2 the farewell borrel stays at 17:00, and "Awards & closing" is shortened to absorb the shift. On day 1 "Refreshments" still ends at 17:30 and the dinner stays at 19:00.
- No extra setting is needed: a session with six accepted talks is the extended one. The decisions list shows "6 talks: session extended by 12 min" instead of a red warning.
- Limits, shown as warnings and blocking publication: more than six talks in a session, or more than two extended sessions in total.

Result with today's decisions (S6 has six talks):

```text
Day 2            now            with 6 talks in S6
S6               14:00-15:30    14:00-15:42
Keynote 2        15:45-16:30    15:57-16:42
Awards & closing 16:30-17:00    16:42-17:00
Farewell borrel  17:00-18:30    17:00-18:30
```

- The shifted times are used everywhere the timetable appears: the SOC schedule tab, the public Program page once the schedule is published, the programme PDF, and the session and time printed in decision emails.
- Until the schedule is published, the public website keeps showing the current provisional timetable.

## 2. Provisional decision in the Excel export

On the Abstracts sheet, four new columns:

- Provisional decision: Talk, Online, Rejected, or empty
- Decision status: Draft, Confirmed, or Emailed
- Note to authors
- Provisional DOI, when one has been reserved

On the Session averages sheet: number of talks, online and rejected per session. The Notes sheet gets a line explaining that decisions are provisional until confirmed.

## 3. Word programme from the SOC page

A button "Download programme (Word)" on the SOC page, for admins and SOC, producing an editable document that mirrors what the website will show:

- Title page marked "Provisional programme: confidential until decisions are sent", with the date of export.
- Day 1 and Day 2 timetable with the shifted times, including breaks, keynotes and dinner.
- Per session: the expert talk, then each accepted talk with time, title, presenter and affiliation ("X on behalf of Y" where a substitute presents), full author list and DOI.
- A final section "Online abstracts" per session with title, authors and DOI.
- Rejected abstracts, scores, reviewer names and author emails are left out.
- If the schedule has not been saved yet, talks are ordered by average score within their session, as the "Propose schedule" button does.

## 4. Provisional DOIs

- A DOI number is reserved when a draft record is prepared on Zenodo in the DOIs & publication tab. Nothing becomes public at that point.
- Under the current rule, drafts are prepared only for confirmed decisions. So the Word document and the Excel show the reserved DOI where it exists, and "DOI: to be assigned" otherwise.
- Test-environment numbers are labelled "test DOI", so they are not mistaken for real ones.
- Permanent release still needs each author's permission, as agreed. This plan does not change that and reserves nothing by itself.

## What you will need to do afterwards

1. Check the six talks in S6 and, if wanted, add a sixth talk to one more session.
2. Confirm the decisions, then prepare the DOI drafts in the publication tab to get real provisional numbers.
3. Download the Excel and the Word programme again; they will then contain the DOIs.

## Technical details

- `src/lib/proposeSchedule.ts`: add `MAX_PAPERS_PER_SESSION = 6` and `MAX_EXTENDED_SESSIONS = 2`; new pure `shiftedProgramme(programDays, talksPerSession)` returning day rows with recalculated times (session end extended, later rows shifted, the day's last fixed-end item compressed: "Awards & closing" on day 2, "Refreshments" on day 1; items written as "from 19:00" untouched). `paperTime`, `retime`, `overfullSessions` and `canPublish` take the shifted start of each session and the new limits.
- `src/pages/Program.tsx`, `src/lib/programPdf.ts`, `src/components/SocDecisionsWorkflow.tsx`: read times from `shiftedProgramme`, with talk counts from the published schedule or the SOC's slots.
- Decision emails use the stored slot times, which `retime` already writes, so no change in `send-author-email` beyond a check of the wording.
- `src/lib/excelExport.ts`: also load `abstract_decisions` and `abstract_publications` (production first, then sandbox, by `abstract_id`) and pass them to `buildAbstractsWorkbook`.
- New `src/lib/programmeDoc.ts` using the `docx` package (new dependency), with a pure builder that takes sessions, slots, decisions, authors and DOIs; download triggered from `src/pages/Soc.tsx`.
- No database change.
- Tests in `tests/`: shifted timetable for S6 with six talks (values from the table above), two extended sessions on one day, the limits, the Excel decision columns, and the programme content (no rejected abstracts, "on behalf of", DOI fallback text).
- Checks: tests, build entry, a downloaded Excel and Word file read back, and the SOC schedule tab in the browser.
- Memory and AGENTS.md updated with the timetable rule.

## Optional ideas

- A PDF version of the same programme document.
- A per-session choice of which item absorbs the shift, instead of the fixed rule above.
