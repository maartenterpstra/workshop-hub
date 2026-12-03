# Clarify the review score scale

## What changes
On the reviewer page, make it clear that 1 is low and 5 is high:
- Each score label reads e.g. "Technical rigor (1 = low, 5 = high)" instead of "(1–5)".
- One short line above the five scores: "Score each criterion from 1 (low / poor) to 5 (high / excellent)."

Nothing else changes: scoring, saving and submitting stay as they are.

## Technical details
- File: src/pages/Review.tsx only — label text at the score grid (~line 395) plus one helper paragraph above the grid.
