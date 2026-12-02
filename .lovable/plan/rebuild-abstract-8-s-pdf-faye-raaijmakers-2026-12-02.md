# Rebuild abstract #8's PDF (Faye Raaijmakers)

The stored PDF for #8 is one page holding only the last lines of the conclusion. Her full structured text (397 words) and figure 1 are saved, and there is only one version, so the PDF gets rebuilt from those.

## Steps
1. Make a new anonymous PDF from the saved title, session (S5), Introduction, Methods, Results, Conclusion and figure 1, laid out like the AIinRT2027 template, at most two A4 pages, with no author names, affiliations or document metadata.
2. Check it visually and search its text for author names, emails and "UMC"/"Utrecht" before using it.
3. Upload it as a new file next to the old one and point abstract #8 at it, so reviewers and the SOC page see the full version. The old file stays as a backup.
4. Rebuild the S5 chair bundle with the new #8 pages (and #95 kept), save it in Files and in the SOC email attachments.
5. Report back. Nothing is emailed: you can send the updated S5 bundle to Fiorino and van Ooijen, and optionally tell Faye and #8's reviewers, from the existing email sections.

## Technical details
- Text from abstracts.background/methods/results/conclusion; figure from abstracts.figure_paths[0] in storage; PDF built with reportlab (DejaVu font), metadata cleared.
- New object at the same folder as abstracts.file_path, e.g. AIinRT27-008_rebuilt.pdf; update abstracts.file_path via SQL. pdf_anon_checked_at set once the anonymity check passes.
- S5 bundle regenerated with pypdf, replacing #8's pages; uploaded to soc-files/bundles/.
