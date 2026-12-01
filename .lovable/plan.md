# Send chair bundles and add SOC mailing

## 1. Chair email addresses (from your 1 Dec message)

| Session | Chairs | Bundle |
|---|---|---|
| S1 Segmentation & Registration | stine.korreman@clin.au.dk, mauricio.reyes3@unibe.ch, eliana.vasquezosorio@manchester.ac.uk | S1 PDF (12.9 MB) |
| S2 Reconstruction & Synthesis | christian.jamtheimgustafsson@skane.se, j.sonke@nki.nl | S2 PDF (11.5 MB) |
| S3 Foundation Models, Explainability & Uncertainty | ana.barragan@uclouvain.be, M.L.Terpstra-5@umcutrecht.nl, jpascau@ing.uc3m.es | S3 PDF (9.9 MB) |
| S4 Dose & Adaptive Workflows | steve.jiang@utsouthwestern.edu, guillaume.landry@med.uni-muenchen.de, M.L.Terpstra-5@umcutrecht.nl | S4 PDF (7.4 MB) |
| S5 Clinical Predictions & Outcomes | fiorino.claudio@hsr.it, p.m.a.van.ooijen@umcg.nl | S5 PDF (5.8 MB) |
| S6 Implementation, QA & Ethics | wouter.vanelmpt@maastro.nl, C.A.T.vandenBerg@umcutrecht.nl, barbara.knaeusl@meduniwien.ac.at | S6 PDF (7.9 MB) |

"Nico vd Berg" is matched to C.A.T. van den Berg (Cornelis). Javier Pascau is added to S3. Marry van den Heuvel-Eibrink and Geert Janssens chair no session, so they get no bundle.

## 2. Send the bundles

- One email per session, sent to that session's chairs, CC m.maspero@umcutrecht.nl, from abstracts@aiinrt.org via the existing Resend connection.
- Body: the existing chair email draft, filled in with chair names and session, ending "Matteo".
- Attachment: only that session's PDF (each is under Resend's 40 MB limit).
- Before sending: show you the six recipient lists and the final text once for a go-ahead; after sending, report each email's delivery id. Each send is also written to the admin sent-mail log.

## 3. SOC members and email from the SOC page

- Add a SOC member list (the 16 people above plus m.maspero@umcutrecht.nl), each with name, email and chaired session(s).
- New "Email SOC" panel on the SOC page (admins only): choose all SOC, chairs of one session, or individuals; write subject and text; optional file attachment; m.maspero@umcutrecht.nl always in CC; preview recipients before sending; logged in the sent-mail log.
- Sending goes through a new admin-only backend function using Resend, with input checks and a per-day limit like the other email functions.

## Technical details

- Table `soc_members` (name, email, sessions[]), admin-only RLS + grants; seeded with the list above.
- Edge function `send-soc-email`: verifies admin role, validates recipients against `soc_members`, attachments ≤ 35 MB total, writes to the existing admin mail log.
- Bundle sends in step 2 use this same function from the sandbox (or a one-off Resend call) so they appear in the log.
- Add a rule to AGENTS.md: SOC emails only go to `soc_members` via `send-soc-email`.
