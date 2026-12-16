import { PDFDocument, StandardFonts } from 'pdf-lib';
import type { Publication } from '@/hooks/usePublishedAbstracts';

const TAG: Record<string, string> = { oral: 'Oral', poster: 'Physical poster', online: 'Online poster', invited: 'Invited' };
export const NO_SESSION = 'Invited talks';
export const sessionOf = (p: { session_name: string | null }) => p.session_name ?? NO_SESSION;

/** Contents of an abstract book: grouped by session, then talk, physical poster and online poster. */
export function bookContents<T extends { kind: string; slug: string; session_name: string | null }>(items: T[]) {
  const accepted = items.filter((p) => p.kind !== 'book');
  const names = [...new Set(accepted.map(sessionOf))].sort((a, b) => Number(a === NO_SESSION) - Number(b === NO_SESSION) || a.localeCompare(b));
  const rank = (k: string) => ['invited', 'oral', 'poster', 'online'].indexOf(k);
  return names.map((session) => ({
    session,
    items: accepted.filter((p) => sessionOf(p) === session)
      .sort((a, b) => rank(a.kind) - rank(b.kind) || a.slug.localeCompare(b.slug, undefined, { numeric: true }))
      .map((p) => ({ item: p, tag: TAG[p.kind] ?? p.kind })),
  }));
}

export async function abstractBook(items: Publication[], progress: (n: number) => void, subtitle?: string) {
  const doc = await PDFDocument.create(); const font = await doc.embedFont(StandardFonts.Helvetica);
  let page = doc.addPage([595.28, 841.89]), y = 790;
  const write = (text: string, size = 11) => {
    const printable = text.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^\x20-\x7e]/g, '-'); let row = '';
    for (const word of printable.split(/\s+/)) {
      if (font.widthOfTextAtSize(row + ' ' + word, size) > 505 && row) { if (y < 60) { page = doc.addPage([595.28, 841.89]); y = 790; } page.drawText(row, { x: 44, y, size, font }); y -= size + 8; row = word; }
      else row += (row ? ' ' : '') + word;
    }
    if (y < 60) { page = doc.addPage([595.28, 841.89]); y = 790; } page.drawText(row, { x: 44, y, size, font }); y -= size + 10;
  };
  write('AIinRT2027 - Abstract book', 22); write('Utrecht - 1-2 April 2027'); if (subtitle) write(subtitle); y -= 20;
  const groups = bookContents(items);
  for (const g of groups) {
    y -= 6; write(g.session, 14);
    for (const { item: p, tag } of g.items) { write(`[${tag}] ${p.title}`); write('DOI: ' + p.doi, 9); }
  }
  const accepted = groups.flatMap((g) => g.items.map((x) => x.item));
  for (let i = 0; i < accepted.length; i++) {
    const p = accepted[i]; const u = new URL(p.pdf_url);
    if (!['https://zenodo.org', 'https://sandbox.zenodo.org'].includes(u.origin)) throw new Error('Unexpected archive PDF address.');
    const r = await fetch(u); if (!r.ok) throw new Error('Could not download ' + p.title);
    const pdf = await PDFDocument.load(await r.arrayBuffer());
    for (const pg of await doc.copyPages(pdf, pdf.getPageIndices())) doc.addPage(pg);
    progress(i + 1);
  }
  return new Blob([await doc.save() as Uint8Array<ArrayBuffer>], { type: 'application/pdf' });
}
