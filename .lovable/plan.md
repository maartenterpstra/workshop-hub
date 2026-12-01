# Review bundles for the session chairs

One downloadable bundle per session (S1–S6), saved to your Files, to send to the chairs listed in the uploaded table. The website does not change.

## What each bundle contains
- A cover page: session name, chairs, number of abstracts, the five scoring criteria (1–5), and the key dates (review deadline 15 December 12:00, SOC meeting 16 December 16:00–17:00 online).
- An index table: abstract number, title, second session if chosen.
- The anonymised abstract PDFs, merged in abstract-number order, each starting with a separator page showing its number and title.
- No author names, emails, scores or reviewer identities (scores follow after 15 December, as your email says).

Sessions use the primary session as currently stored (including any SOC moves): S1 22, S2 14, S3 12, S4 13, S5 13, S6 18 abstracts. Withdrawn abstracts and the reviewer example are left out.

## Chairs (from your table)
- S1 Segmentation & Registration — Stine Korreman, Mauricio Reyes, Eliana Vasquez Osorio
- S2 Reconstruction & Synthesis — Christian Gustafsson, Jan Jakob Sonke
- S3 Foundation Models, Text, Explainability & Uncertainty — Ana Barragán-Montero, Maarten Terpstra
- S4 Dose & Adaptive Workflows — Steve Jiang, Guillaume Landry, Maarten Terpstra
- S5 Clinical Predictions & Outcomes — Claudio Fiorino, Peter van Ooijen
- S6 Implementation, QA & Ethics — Wouter van Elmpt, Nico vd Berg, Barbara Knäusl

## Output
- `/mnt/documents/chair-bundles/S1_Segmentation_Registration.pdf` … `S6_….pdf`
- `/mnt/documents/chair-bundles/chair-bundles.zip` with all six.
- A draft email text for the chairs based on your message.

## Technical details
- Read abstracts + topics from the database; download PDFs from the private `abstracts` bucket with the backend's storage access, strip metadata (same approach as the site's anonymiser), merge with pypdf, cover/index pages with reportlab.
- Check every bundle: page count, abstract count per session, and no author email/name strings in the extracted text.
- Abstract #1 (no figure) and #76 (mentions Maastro) are included as they are.
