# Accepted abstracts with a DOI each, published on the website

## Decisions
- The SOC chooses **Accept (talk)**, **Accept (online)** or **Reject** for each abstract.
- Online abstracts are not in the programme. They are published on the website and in the abstract book (the bundle), like the talks.
- Invited keynote talks are also published, each with its own DOI.

## Where the DOIs come from: Zenodo
Zenodo is the free repository run by CERN and funded by the EU (OpenAIRE). It gives each item a DataCite DOI (10.5281/zenodo.…) that is recognised worldwide, shows up in Google Scholar and ORCID, and stores the PDF permanently. It has an API, so the whole process can run automatically. Other options I considered:
- **Your own DataCite membership** (for example through the UU or UMCU library): gives your own DOI prefix, but takes setup time and may cost money.
- **Crossref**: costs money and is meant for publishers.
- **OSF or Figshare**: also work, but are less tied to EU research.

Zenodo is the best fit. A Zenodo **community** called "AIinRT2027" groups all the abstracts in one place.

## What gets published for each accepted abstract
- On Zenodo: the anonymised PDF, title, authors with affiliations (and ORCID if available), the abstract text, keywords (the session), licence CC BY 4.0, the type "Conference paper / abstract", and the conference details (AIinRT2027, 1–2 April 2027, Utrecht).
- On the website: a stable page at `aiinrt.org/abstracts/<number>` showing the title, authors, abstract text, figures, the PDF, the DOI badge and a "Cite this" box (APA and BibTeX). Every DOI record links back to this page.
- A public **Abstracts** page lists all of them by session, with separate sections for talks and online abstracts. The programme links each talk to its page.
- The abstract book (bundle) gets the DOI printed on each abstract and its own DOI for the whole book.

## Automation (admins only, nothing goes out without your confirmation)
```text
Decisions confirmed → "Prepare DOIs" (Zenodo draft + reserved DOI, private)
                    → you check a dry-run list
                    → "Publish on Zenodo" + publish website pages
```
- Each DOI is reserved first, so it can appear in the PDF and the decision email before the record goes public.
- First practise on Zenodo's test site (sandbox), then switch to the real one.
- Fixing a mistake later creates a new version; the DOI keeps pointing to the newest one.

## What you need to provide
- A Zenodo account (the organisers' account, ideally under UMCU), with a personal access token added as a secret.
- Agreement that publishing with author names is fine. Proposal: the decision email says the abstract will be published under CC BY 4.0, and authors can opt out by a set date; anyone who opts out keeps only the website listing without a DOI.

## Technical details
- Migration: allow `online` in `abstract_decisions` and add `accepted_online` to `abstract_status`. New table `abstract_publications` (abstract_id or speaker key, zenodo_id, doi, record_url, status draft/published, published_at), readable by anyone only when status = published, written only by admins and service_role.
- Edge function `zenodo-publish` (admin JWT; actions `prepare`, `publish`, `dry_run`; uses `ZENODO_TOKEN` and `ZENODO_BASE`, sandbox or production). It uses the deposit API with `prereserve_doi`, uploads the PDF from storage, and adds the community and `related_identifiers` pointing to the page URL.
- Public read through `get_published_abstracts()` (security definer). It returns only published, accepted items, with no scores, reviewer data or author emails.
- New pages `/abstracts` and `/abstracts/:number`, plus sitemap entries and Scholarly JSON-LD with `citation_*` meta tags, so Google Scholar can index them.
- SOC page: a third decision option, plus a "DOIs" step after confirmation. The decision email now includes the reserved DOI and the page link.
- Tests: building the citation text and mapping the metadata.

## Open points
- The licence (CC BY 4.0 proposed) and the opt-out date.
- Whether the PDFs published openly should be the anonymised versions, or versions that include the author block.
