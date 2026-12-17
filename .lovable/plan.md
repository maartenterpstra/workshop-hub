# Programme availability disclaimer and Home announcement

## Changes

1. Announce **“The full programme is live”** on Home, with a clear link to the Program page. Replace the wording that says the agenda is still being shaped, while retaining the event overview.
2. Add this prominent disclaimer on the Program page:
   **“The programme is subject to modification until 15 January 2027, depending on presenting authors’ availability.”**
3. Replace the Program page’s published-state “Final programme” labels with “Published programme” wording so the page does not contradict the disclaimer.
4. Include the same disclaimer in the downloadable programme PDF and the SOC Word programme, while preserving the Word export’s confidential/provisional notices.
5. Keep the existing abstract-consent and DOI publication timeline unchanged. This is a wording-only update: no changes to talks, posters, saved times, decisions, attendance responses or publication rules.

## Technical details

- Home currently says the final agenda is still being shaped, and its Program card does not announce that the full programme is live (`src/pages/Home.tsx`).
- The Program page and PDF currently describe a published schedule as final (`src/pages/Program.tsx`, `src/lib/programPdf.ts`). Update those labels alongside the disclaimer.
- Place the disclaimer in the opening notices of the PDF and Word export (`src/lib/programmeDoc.ts`), using existing text wrapping and document layout.

## Verification

- Check Home and Program on desktop and phone-sized screens for clear wording and a working programme link.
- Download and inspect the PDF and Word programme to confirm the disclaimer appears without clipping or obscuring programme content.
- Check the latest build result and run the existing tests; leave publication dates and all underlying programme behaviour untouched.
