# Talks, physical posters and online posters

## Confirmed behaviour

- Support three accepted formats: **talk**, **physical poster** and **online poster**, plus rejection.
- Talk selection remains an SOC decision. Among non-talks, the existing higher score threshold (currently 3.51) selects physical posters; a new editable threshold, initially **3.0**, selects online posters.
- Reclassify the current unconfirmed drafts accordingly: 31 talks stay unchanged, the 10 current “online” abstracts become physical posters, 36 rejected abstracts scoring 3.0–3.5 become online posters, and 16 below 3.0 remain rejected. The SOC can still override individual outcomes before confirmation.
- Online posters require no physical poster space. Authors attending the workshop may use provided PCs during breaks to discuss their work.
- Every accepted abstract receives an abstract-only DOI workflow. Poster PDFs will be collected outside the website later; this change adds no poster-upload feature.
- Explicit author permission for public archiving under **CC BY 4.0** remains required before permanent DOI publication.
- Acceptance emails invite all talks and both poster formats to the **phiRO virtual special issue**, using the existing special-issue link.
- First authors must log in and respond by **15 January 2027, 23:59 Amsterdam time**. A talk or physical poster with nobody attending automatically becomes an online poster and remains eligible for an abstract DOI.
- No response is not treated as non-attendance: it leaves the accepted format unchanged and flags the response as overdue for SOC follow-up.

## 1. SOC decisions and thresholds

- Rename the decision choices to Talk, Physical poster, Online poster and Reject, while retaining the existing stored `online` value for online posters to limit disruption.
- Label the existing higher setting “Physical poster threshold” and add “Online poster threshold”, both admin-editable from 1–5.
- Apply threshold suggestions only to non-talks and only while decisions are unconfirmed; never overwrite a confirmed decision merely because a threshold changes.
- Show per-session totals for all four outcomes, original-format information after a non-attendance conversion, attendance response, publication permission and overdue status.
- Preserve admin-only decision control, the own-abstract safeguard and Matteo’s super-admin exemption.
- Keep only talks in the timed programme. Physical posters appear in a separate poster list; online posters do not consume talk slots or physical poster capacity.

## 2. Author response after the official email

- Add a response panel to My Abstracts only after that abstract’s decision email has been sent, keeping preliminary decisions private.
- Let the submitting account or a signed-in, mailbox-verified first author respond; other co-authors remain read-only.
- For talks and physical posters, ask: “Will you or a co-author present this work in Utrecht?” For online posters, ask whether the author expects to attend and use a discussion PC during breaks.
- Require an explicit checkbox confirming that all authors permit publication of the **abstract PDF, title and author names under CC BY 4.0 with a Zenodo DOI**. Record who responded and when.
- Allow corrections until the deadline. Before the deadline, changing attendance from “no” back to “yes” restores the original talk or physical-poster format; the latest saved answer applies.
- When “no” is saved for a talk or physical poster, convert it to an online poster, preserve the original accepted format for the audit trail, remove any talk slot and update the author-facing outcome immediately. Alert the SOC to retime/republish the programme; send no automatic follow-up email.
- After the deadline, lock author editing and leave corrections to admins.

## 3. Decision emails for review before sending

Retain the existing rules: first author only, one merged email per recipient across multiple abstracts, anonymous reviewer comments, per-category averages and overall average, and no automatic sending.

### Shared acceptance wording

> Dear [first author name],
>
> Your abstract “[title]” has been accepted as a **[talk / physical poster / online poster]** for AIinRT2027, 1–2 April 2027 in Utrecht.
>
> Please log in at https://aiinrt.org/my-abstracts by **15 January 2027** to confirm attendance and publication permission. We need both answers to finalise the programme and archive your abstract with a DOI.
>
> **Attendance:** [format-specific paragraph below]
>
> **Publication:** Please confirm that all authors agree to publication of the abstract PDF, title and author names under Creative Commons Attribution 4.0 (CC BY 4.0), including archival on Zenodo with a DOI. This concerns the abstract only; poster files will be collected separately later.
>
> **phiRO virtual special issue:** Authors of accepted work are invited to submit to the phiRO special issue “Development and Clinical Implementation of Artificial Intelligence in Radiotherapy”: [existing phiRO VSI URL].
>
> Anonymous reviewer feedback and average scores for this abstract appear below.

### Format-specific paragraphs

- **Talk:** include session/time and “9 minutes presentation + 3 minutes discussion”. Ask whether the presenter will attend and register. State: “If nobody can present in Utrecht, the contribution will become an online poster.”
- **Physical poster:** ask whether a presenter will attend, register and present the poster. State: “If nobody can attend, the contribution will become an online poster; no physical poster space will be reserved.”
- **Online poster:** state that no physical poster is required, and that PCs will be available during breaks for attending authors who wish to discuss their work. Attendance or non-attendance does not change this format.

For multiple abstracts, repeat the title, outcome, attendance instructions and feedback within the same email. Rejection emails retain feedback but omit attendance, publication and phiRO invitations. The existing Preview decision emails view will show the exact merged messages for revision and approval before any send.

## 4. Public pages, DOI and exports

- Update Program, Abstracts, abstract pop-ups, citation exports and abstract-book labels to distinguish Talk, Physical poster and Online poster.
- List released physical posters separately from timed talks; show presenter/authors using the existing affiliation display. List released online posters on Abstracts with the PC-during-breaks explanation.
- Prepare DOI drafts for confirmed talks and both poster formats. Archive only the abstract PDF and metadata, and release publicly only after explicit permission and the existing admin confirmation.
- Propagate non-attendance conversions into publication drafts so a converted contribution is labelled online poster and no longer receives talk/poster placement.
- Update Excel and Word exports with physical/online poster decisions, attendance, permission and original-format conversion; keep scores, reviewer identities and emails out of public outputs.

## Technical details

- Extend the decision check to allow `oral`, `poster`, `online` and `reject`; map poster to `accepted_poster` and online poster to `accepted_online`.
- Reuse `online_score_threshold` as the physical-poster cutoff and add `online_poster_score_threshold` plus `author_response_closes_at` to `app_config`.
- Add one private response row per abstract containing attendance, publication consent, original accepted format, respondent and timestamps. Use a guarded database function for author submissions rather than opening direct public writes.
- That function must verify the emailed decision, respondent identity and mailbox, response deadline and current outcome; it also removes obsolete talk slots and synchronises permission to the existing publication workflow.
- Extend publication kinds and public-read labels for physical posters while keeping unreleased records private.

## Verification and rollout

- Test threshold boundaries, SOC overrides, first-author/submitter access, co-author read-only access, the 15 January cutoff, attendance corrections, both conversion directions and overdue handling.
- Test merged emails for every outcome and mixed outcomes, ensuring reviewer identities never appear and rejected-only recipients receive no acceptance material.
- Test that converted talks leave the programme, both poster formats receive the correct public labels, and no poster file is required or archived.
- Exercise SOC, author and public views on desktop and mobile; run the full test suite and inspect generated emails, Excel and Word output.
- Start with email dry runs and Zenodo sandbox drafts. **Send no decision emails and create no permanent DOI records until you approve the revised email wording and final classified list.**
