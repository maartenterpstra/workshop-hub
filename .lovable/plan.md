# Faster scoring on the review form

## Today (checked in the code)

Each of the five scores and the recommendation is a drop-down list: click to open, then click a number. There's no quick way to type a score, and after submitting the reviewer has to pick the next abstract from the buttons at the top.

## Changes

1. **Score by typing or clicking**: each score becomes a small row of buttons 1–5 (one click) with a box next to it where the reviewer can type the number. Typing 1–5 fills it in and jumps to the next score, so all five scores can be entered as e.g. `4 3 5 4 4` without the mouse. Other keys are ignored. The drop-down list stays available for anyone who prefers it.
2. **Recommendation by keyboard**: the same buttons (Accept oral, Revise, Reject), and pressing O / V / R picks one when that row is focused.
3. **Next abstract**: after "Submit review" or "Update review", a "Next abstract to do →" button takes the reviewer to the next unfinished abstract and back to the top.
4. **Progress line** at the top: "7 of 12 submitted · 2 drafts".
5. **Keyboard save**: Ctrl/⌘ + S saves the draft, Ctrl/⌘ + Enter submits (with the usual checks).
6. **Live average**: a small "Your average: 4.0" under the scores so reviewers can check consistency.

## Optional ideas

- Show the abstract PDF next to the form on wide screens instead of in a pop-up.
- Short shortcut hint line ("Type 1–5 · Ctrl+S save · Ctrl+Enter submit").

## Technical details

- New `ScoreInput` component in `src/components/` (radio group with `role="radiogroup"`, number `Input` with `inputMode="numeric"`, maxLength 1, refs to move focus to the next field); keeps the existing Select as a fallback inside it.
- `src/pages/Review.tsx`: use `ScoreInput` for the five scores; keydown handler on the form for Ctrl/⌘+S/Enter; "next to do" from `reviewState`; progress count from the same helper.
- Unit test in `tests/` for the digit-parsing rule (only 1–5 accepted; anything else leaves the score unchanged).
- No database changes; drafts and autosave behave as now.
