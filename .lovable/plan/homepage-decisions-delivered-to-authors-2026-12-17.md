# Homepage: decisions delivered to authors

## Changes

- Update the Home timeline to clearly show **“Abstract decisions sent to authors”** with a completed status, replacing the current approximate wording **“around 17 December 2026.”** Do not invent an exact sending date.
- Add a brief, visible message on Home: **“Abstract decisions have been sent to authors. Accepted authors should confirm attendance and publication permission by 15 January 2027.”**
- Update the submission-closed notice displayed on Home so it also says decisions have been sent, rather than advertising an upcoming decision date. Keep other pages unchanged.
- Keep the full-programme announcement and availability disclaimer unchanged.
- Keep this change limited to homepage wording. Do not send emails or change decisions, author responses, publication dates or other pages.

## Technical details

- Home currently reads the decision milestone from `siteConfig.abstractDecisionsOn`, whose value is “around 17 December 2026.” Use completed wording for the Home timeline rather than changing unrelated uses of the shared date.
- Check the shared `DeadlineCountdown` notice used on Home and provide completed wording for its Home instance without changing other pages.
- Use the existing homepage information area and styling for the announcement.

## Verification

- Check Home on desktop and phone screens: decisions are clearly completed, the 15 January response deadline remains visible, and no approximate future decision wording remains.
- Check the latest application build result.
