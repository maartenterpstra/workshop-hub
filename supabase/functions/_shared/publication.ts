export const PUBLICATION_ORIGIN = 'https://workshop-spark-25.lovable.app';
export type Creator = { name: string; affiliation?: string; orcid?: string };
export function landingUrl(slug: string) { return `${PUBLICATION_ORIGIN}/abstracts/${encodeURIComponent(slug)}`; }
export function canRelease(opens: string | null, now: number, rights: boolean, accepted: boolean) {
  return !!opens && now >= new Date(opens).getTime() && rights && accepted;
}
export function canAccessAbstract(opens: string | null, now: number, rights: boolean, accepted: boolean, hasFile: boolean) {
  return canRelease(opens, now, rights, accepted) && hasFile;
}
export function escapeHtml(value: string) {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
export function depositionMetadata(item: { title: string; creators: Creator[]; abstract_text: string; slug: string; session_name?: string | null; kind: string }, community?: string | null) {
  return {
    title: item.title,
    upload_type: 'publication', publication_type: item.kind === 'book' ? 'book' : 'conferencepaper',
    description: `<p>${escapeHtml(item.abstract_text).replace(/\n/g, '<br/>')}</p><p>AIinRT2027, Utrecht, 1–2 April 2027. ${escapeHtml(item.kind === 'invited' ? 'Invited talk' : item.kind === 'online' ? 'Online poster abstract' : item.kind === 'poster' ? 'Physical poster abstract' : item.kind === 'book' ? 'Abstract book' : 'Oral abstract')}.${item.kind === 'invited' || item.kind === 'book' ? '' : ' The archived file contains the abstract only.'}</p>`,
    creators: item.creators.map(c => ({ name: c.name, ...(c.affiliation ? { affiliation: c.affiliation } : {}), ...(c.orcid ? { orcid: c.orcid } : {}) })),
    access_right: 'open', license: 'cc-by-4.0',
    keywords: ['AIinRT2027', 'Artificial intelligence', 'Radiotherapy', ...(item.session_name ? [item.session_name] : [])],
    conference_title: 'AIinRT2027 — Artificial Intelligence in Radiotherapy', conference_place: 'Utrecht, Netherlands', conference_dates: '1–2 April 2027', conference_url: PUBLICATION_ORIGIN,
    related_identifiers: [{ identifier: landingUrl(item.slug), relation: 'isSupplementTo', scheme: 'url' }],
    prereserve_doi: true,
    ...(community ? { communities: [{ identifier: community }] } : {}),
  };
}
export function citation(item: {title: string; creators: Creator[]; doi?: string | null; slug: string}) {
  const names = item.creators.map(c => c.name);
  const link = item.doi ? `https://doi.org/${item.doi}` : landingUrl(item.slug);
  const apa = `${names.join(', ')}. (2027). ${item.title}. AIinRT2027, Utrecht. ${link}`;
  const safe = (s: string) => s.replace(/[{}\\]/g, '');
  const key = `AIinRT2027_${safe(item.slug).replace(/[^a-zA-Z0-9]/g, '_')}`;
  const bibtex = `@inproceedings{${key},\n  author = {${names.map(safe).join(' and ')}},\n  title = {${safe(item.title)}},\n  booktitle = {AIinRT2027 — Artificial Intelligence in Radiotherapy},\n  year = {2027},\n${item.doi ? `  doi = {${safe(item.doi)}},\n` : ''}  url = {${safe(link)}}\n}`;
  const line = (s: string) => s.replace(/[\r\n]+/g, ' ');
  const ris = ['TY  - CPAPER', ...names.map(n => `AU  - ${line(n)}`), `TI  - ${line(item.title)}`, 'T2  - AIinRT2027 — Artificial Intelligence in Radiotherapy', 'PY  - 2027', 'CY  - Utrecht, Netherlands', ...(item.doi ? [`DO  - ${line(item.doi)}`] : []), `UR  - ${link}`, 'ER  - '].join('\n');
  const csl = JSON.stringify([{ id: key, type: 'paper-conference', title: item.title, author: names.map(n => ({ literal: n })), 'container-title': 'AIinRT2027 — Artificial Intelligence in Radiotherapy', 'event-place': 'Utrecht, Netherlands', issued: { 'date-parts': [[2027, 4, 1]] }, ...(item.doi ? { DOI: item.doi } : {}), URL: link }], null, 2);
  return { apa, bibtex, ris, csl };
}
