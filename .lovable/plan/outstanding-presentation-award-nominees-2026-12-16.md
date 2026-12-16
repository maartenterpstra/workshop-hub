# Outstanding Presentation Award nominees

## Outcome

Identify the highest-scoring accepted talk in each session, mark those abstracts on the SOC decisions page, and notify every nominee in the existing decision email. The current data has one clear leader in each of the six sessions, so six first authors will receive the nomination text when decision emails are sent.

The review score determines eligibility only. The audience votes during the two workshop days and decides the award winner. This is separate from the existing best-submission phiRO open-access fee waiver.

## Nomination rule

- Consider only non-withdrawn abstracts whose current SOC decision is **Accept (talk)**. Physical posters, online posters, rejected abstracts and abstracts without a complete score are not nominees.
- Group talks by their current SOC session assignment and compare the same unrounded, equally weighted reviewer average already shown on the SOC page. Do not rank by the rounded one-decimal overall score printed in emails.
- Select the talk with the highest average in each session. If several talks share the highest exact average, mark and notify all of them; never use abstract number or submission order as a hidden tie-breaker.
- Show prospective tags while decisions are still drafts so SOC can see the effect of category and decision changes. Compute email nominations again at preview/send time from confirmed talks, so the email reflects the final stored decisions and sessions.
- Recalculate dynamically rather than storing a nominee flag. A score, decision or session change then cannot leave a stale nomination behind.

Current verification baseline:


| Session                                                  | Nominee | Average |
| -------------------------------------------------------- | ------- | ------- |
| S1 Segmentation & Registration                           | #86     | 4.20    |
| S2 Reconstruction & Synthesis                            | #75     | 4.12    |
| S3 Foundation Models, Text, Explainability & Uncertainty | #51     | 4.32    |
| S4 Dose & Adaptive Workflows                             | #72     | 4.68    |
| S5 Clinical Predictions & Outcomes                       | #55     | 4.20    |
| S6 Implementation, QA & Ethics                           | #4      | 4.28    |


## SOC page

- Add a clearly visible **Outstanding presentation nominee** tag with an award icon beside each qualifying talk in the Decisions table.
- Keep the tag visible to SOC/admin only; do not add award labels to the public programme, abstract book or author pages.
- Update the tag immediately when a talk’s decision or session changes. A former nominee loses the tag, and a new leader receives it without a manual refresh.
- Add a short explanation near the decisions summary: “Highest-scoring accepted talk per session; audience votes during the workshop.” For a tie, use wording that makes joint eligibility clear.
- Preserve all existing decision locks, own-abstract restrictions, schedule controls, response handling and thresholds.

## Decision email

Add the following block only to a nominated talk’s section, using the actual session name:

> **Outstanding Presentation Award:** This abstract is the highest-scoring accepted talk in [session name] and is therefore eligible for the Outstanding Presentation Award. The audience will vote during the two workshop days (1–2 April 2027). This nomination concerns eligibility for the audience vote, not the final award result.

For a tied top score, say “joint highest-scoring accepted talk” and explain that all tied talks are eligible.

- Include the block in both the admin dry-run preview and the real email.
- Keep the existing acceptance subject and all attendance, abstract-only CC BY 4.0, DOI and phiRO VSI instructions unchanged.
- Keep one merged email per first author. If an author has several abstracts, the nomination appears only inside the relevant talk’s section.
- Do not send a separate nomination email and do not add nomination text to physical-poster, online-poster or rejection messages.
- No emails will be sent while implementing or testing this change.

## Technical changes

1. Add a small pure browser-side nominee selector in `src/lib/awardNominees.ts`. It will accept talk IDs, session IDs and exact SOC averages and return the nominated IDs plus tie status.
2. Use that selector in `SocDecisionsWorkflow.tsx` with the existing `active`, `decisions`, `sessionOf()` and `avgScore` data. Render the tag from the derived result; no new table or stored nominee column is needed.
3. Add the equivalent small selector for the email runtime under `supabase/functions/_shared/`, because deployed functions cannot import `src/`. Give both selectors the same fixtures for leading scores, ties and excluded formats.
4. In `send-author-email`, load each talk’s current topic/session and retain an unrounded equal-weight average alongside the existing display-score calculation. Determine nominees across all confirmed talks before merging messages by recipient.
5. Extend the shared `decisionEmail` helper with optional nomination information. Ordinary calls remain unchanged; only nominated oral sections receive the extra paragraph.
6. Add focused tests under `tests/` for:
  - one leader per session and isolation between sessions;
  - exact-score ordering rather than rounded-score ordering;
  - joint nominees on an exact tie;
  - exclusion of posters, rejections, withdrawn and unscored abstracts;
  - tag changes after a decision or session change;
  - nomination wording in a nominated talk only, including merged-email behaviour;
  - no duplication of existing feedback or acceptance instructions.
7. Record the derived-nomination and audience-vote rule in project documentation and memory without changing the existing best-paper fee-waiver rule.

## Verification

- Run the complete `bun test tests/` suite and check the application build result.
- Check the signed-in SOC page at desktop and mobile widths: the six current talk rows above carry the tag, other formats do not, and the existing table remains usable.
- Compare the SOC nominees with an independent database score query using the current session assignments.
- Use the admin decision-email dry run to inspect nominee wording once confirmed decisions are available. Do not confirm decisions or send email merely to test this feature; until then, verify the complete email text with fixtures.
- Confirm that dry runs create no email-log entries, mark no decisions as emailed and cause no real sends.

## Out of scope

- Audience-voting software or a public voting page.
- Selecting or announcing the final winner.
- Changes to the separate phiRO best-submission fee waiver.
- Database schema changes, public programme changes, decision confirmation or email delivery.