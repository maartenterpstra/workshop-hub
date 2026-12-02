export const PUBLICATION_ORIGIN = 'https://workshop-spark-25.lovable.app';
export type Creator = { name: string; affiliation?: string; orcid?: string };
export function landingUrl(slug: string) { return `${PUBLICATION_ORIGIN}/abstracts/${encodeURIComponent(slug)}`; }
export function canRelease(closes: string | null, now: number, rights: boolean, accepted: boolean) {
  return !!closes && now >= new Date(closes).getTime() && rights && accepted;
}
export function escapeHtml(value: string) {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
export function depositionMetadata(item: { title: string; creators: Creator[]; abstract_text: string; slug: string; session_name?: string | null; kind: string }, community?: string | null) {
  return {
    title: item.title,
    upload_type: 'publication', publication_type: item.kind === 'book' ? 'conferenceproceedings' : 'conferencepaper',
    description: `<p>${escapeHtml(item.abstract_text).replace(/\n/g, '<br/>')}</p><p>AIinRT2027, Utrecht, 1–2 April 2027. ${escapeHtml(item.kind === 'invited' ? 'Invited talk' : item.kind === 'online' ? 'Online abstract' : item.kind === 'book' ? 'Abstract book' : 'Oral abstract')}.</p>`,
    creators: item.creators.map(c => ({ name: c.name, ...(c.affiliation ? { affiliation: c.affiliation } : {}), ...(c.orcid ? { orcid: c.orcid } : {}) })),
    access_right: 'open', license: 'cc-by-4.0',
    keywords: ['AIinRT2027', 'Artificial intelligence', 'Radiotherapy', ...(item.session_name ? [item.session_name] : [])],
    conference_title: 'AIinRT2027 — Artificial Intelligence in Radiotherapy', conference_place: 'Utrecht, Netherlands', conference_dates: '1–2 April 2027', conference_url: PUBLICATION_ORIGIN,
    related_identifiers: [{ identifier: landingUrl(item.slug), relation: 'isSupplementTo', scheme: 'url' }],
    prereserve_doi: true,
    ...(community ? { communities: [{ identifier: community }] } : {}),
  };
}
export function citation(item: {title: string; creators: Creator[]; doi: string; slug: string}) {
  const names = item.creators.map(c => c.name);
  const apa = `${names.join(', ')}. (2027). ${item.title}. AIinRT2027, Utrecht. https://doi.org/${item.doi}`;
  const safe = (s: string) => s.replace(/[{}\\]/g, '');
  const bibtex = `@inproceedings{AIinRT2027_${safe(item.slug).replace(/[^a-zA-Z0-9]/g, '_')},\n  author = {${names.map(safe).join(' and ')}},\n  title = {${safe(item.title)}},\n  booktitle = {AIinRT2027 — Artificial Intelligence in Radiotherapy},\n  year = {2027},\n  doi = {${safe(item.doi)}},\n  url = {https://doi.org/${safe(item.doi)}}\n}`;
  return { apa, bibtex };
}
