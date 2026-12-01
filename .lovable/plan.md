# Show that submission is closed and decisions come around 17 December

The submission page still uses the "before opening" text after the deadline: it says "Submission opens …". Several places also give 17 December as a fixed date.

## Changes
- **Submission page banner**: once the deadline has passed, show "Abstract submission is closed. Decisions will be communicated around 17 December 2026." Hide the "work submitted elsewhere is welcome" paragraph, because it only matters while people can still submit. Keep the phiRO special-issue link.
- **Home page**: the countdown card reads "Abstract submission is closed — decisions around 17 December 2026". In the key-dates list, the decisions date reads "around 17 December 2026".
- **Home top banner**: keep "Abstract submission is closed — registration is open!".
- **My abstracts**: the read-only notice adds "Decisions will be communicated around 17 December 2026."

## Technical details
- `src/data/siteConfig.ts`: change `abstractDecisionsOn` to "around 17 December 2026", or add a separate `abstractDecisionsLabel` so the exact date stays available for emails.
- `src/pages/Submission.tsx`: add a third state (after the deadline) next to `isOpen`, using the existing submission-close date.
- `src/components/DeadlineCountdown.tsx`, `src/pages/Home.tsx` and `src/pages/MyAbstracts.tsx`: text only.
- No database changes. The database already blocks submissions.
