# Fix the crashing Assignments page

## Cause
The new review progress card is calculated after the page's "Loading…" step. When loading finishes, the page runs one extra calculation it didn't run before, and the app treats that as an error, showing "This page could not be displayed".

## Fix
- Move the progress calculation above the "Loading…" step in the Assignments page so it runs every time.
- Also make it safe if an abstract comes back with a single assignment instead of a list (use the existing list normaliser).

## Check
- Open the Assignments page as an admin in the preview and confirm the progress card and the abstract list show.

## Technical details
- `src/pages/AdminAssignments.tsx`: move `const progress = useMemo(...)` above `if (loading) return ...` (rules of hooks violation).
- Normalise `a.assignments` with the existing `toList` helper in `load()`.
