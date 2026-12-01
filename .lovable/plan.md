# Add two late abstracts (Radiotherapiegroep) with anonymised Word files

Both files are from Radiotherapiegroep, Arnhem/Deventer, sent after the deadline (1 Dec 12:00). The author block is on the last page of each file. The file properties also carry names: Myrna van den Pol, Suzanne de Vette.

## 1. Anonymised Word files (saved to Files)
- **Distance-to-target**: remove the Authors, Affiliations and Topic blocks at the end. Keep both figures, the reference and the AI-use and COI text.
- **Rectum workflow**: remove the Authors and Affiliation blocks at the end. Keep Figure 1, the session line, the AI-use and COI text.
- Both: clear the author and last-editor fields in the file properties, and remove comments and tracked-change authors if there are any. No other wording changes.
- Check: convert each file to PDF, look at the pages, and search the text and metadata for names and "Radiotherapiegroep".
- Output: `Distance-to-target_AIinRT2027_anon.docx`, `Rectum_workflow_AIinRT2027_anon.docx`, plus a PDF of each.

## 2. Abstract records (metadata from the removed pages)
| | Distance-to-target | Rectum workflow |
|---|---|---|
| Session | Segmentation & Registration | Implementation, QA & Ethics |
| Authors (in order) | M. van den Pol – de Wilde, J. Mulder, A.S. Arents-Huls, R. Westendorp, R.G.J. Kierkels, S.P.M. de Vette | S.P.M. de Vette, E.W. Geessinck, M. van den Pol – de Wilde, P.M. Jeene, A. Arents-Huls, R.G.J. Kierkels |
| Affiliation | Dept. of Radiation Oncology, Radiotherapiegroep, Arnhem/Deventer, NL | same |
| Presenting | first author (assumed) | first author (assumed) |
| Disclosures | AI use: Microsoft Copilot (code + text); COI none; funding ZonMW OPERAI 11320102410024; no prior submission | AI use: Microsoft Copilot (grammar); COI none; same funding; no prior submission |

- Title, the four section texts and the word count come from the documents.
- Upload the anonymised PDF and the figures (Distance: 2, Rectum: 1) to the private abstracts storage. Mark the PDF as anonymity-checked.
- Owner: each first author's existing account if one exists (Myrna van den Pol for Distance-to-target, Suzanne de Vette for Rectum workflow, matched by email or name); otherwise Matteo's admin account until they sign up. Insert both as `submitted` with the next abstract numbers, as a one-off admin data load. The closed window stays closed for everyone else.
- Assign 5 reviewers each: topic match first, lowest workload, never an author. The author guard applies.

## Technical details
- Docx: unpack → delete the trailing author paragraphs in document.xml → clear docProps/core.xml and app.xml → repack and validate → LibreOffice to PDF.
- DB: service-level insert into abstracts, abstract_authors and abstract_disclosures, plus a storage upload. The private.pick_replacement_reviewer logic picks 5 reviewers each.
- Afterwards check: 5 distinct reviewers each, 0 author conflicts, PDFs open in the committee pop-up.
