import { test, expect } from 'bun:test';
import { canRelease, citation, depositionMetadata, landingUrl } from '../supabase/functions/_shared/publication';
const item={title:'AI & dose',creators:[{name:'Example Author',affiliation:'Institute'}],abstract_text:'<script>test</script>',slug:'42',kind:'online',session_name:'Dose'};
test('every accepted publication has a stable item-specific landing link',()=>{expect(landingUrl('42')).toBe('https://workshop-spark-25.lovable.app/abstracts/42');});
test('online publication metadata is a conference paper without private review data',()=>{const m=depositionMetadata(item,'aiinrt2027');expect(m.publication_type).toBe('conferencepaper');expect(m.license).toBe('cc-by-4.0');expect(m.creators).toEqual([{name:'Example Author',affiliation:'Institute'}]);expect(m.description).toContain('&lt;script&gt;');expect(m.related_identifiers[0].identifier).toBe(landingUrl('42'));expect(m.communities).toEqual([{identifier:'aiinrt2027'}]);});
test('poster metadata distinguishes formats and archives only the abstract',()=>{for(const [kind,label] of [['poster','Physical poster abstract'],['online','Online poster abstract']] as const){const m=depositionMetadata({...item,kind});expect(m.publication_type).toBe('conferencepaper');expect(m.description).toContain(label);expect(m.description).toContain('abstract only');expect(JSON.stringify(m)).not.toContain('reviewer');}});
test('release requires explicit permission',()=>{expect(canRelease('2026-12-15T11:00:00Z',Date.parse('2026-12-16T11:00:00Z'),false,true)).toBe(false);});
test('release requires acceptance',()=>{expect(canRelease('2026-12-15T11:00:00Z',Date.parse('2026-12-16T11:00:00Z'),true,false)).toBe(false);});
test('release waits until 15 December 2026 noon Amsterdam',()=>{const close='2026-12-15T11:00:00Z';expect(canRelease(close,Date.parse('2026-12-15T10:59:59Z'),true,true)).toBe(false);expect(canRelease(close,Date.parse(close),true,true)).toBe(true);});
test('APA and BibTeX cite the specific DOI',()=>{const c=citation({...item,doi:'10.5281/zenodo.123'});expect(c.apa).toContain('https://doi.org/10.5281/zenodo.123');expect(c.bibtex).toContain('doi = {10.5281/zenodo.123}');});

test('abstract book receives book metadata and its own stable page',()=>{const m=depositionMetadata({...item,kind:'book',slug:'abstract-book'});expect(m.publication_type).toBe('book');expect(m.related_identifiers[0].identifier).toBe('https://workshop-spark-25.lovable.app/abstracts/abstract-book');});

test('RIS and CSL-JSON carry the DOI for reference managers',()=>{const c=citation({...item,doi:'10.5281/zenodo.123'});expect(c.ris).toContain('DO  - 10.5281/zenodo.123');expect(c.ris.startsWith('TY  - CPAPER')).toBe(true);expect(JSON.parse(c.csl)[0].DOI).toBe('10.5281/zenodo.123');});
test('citation without DOI links to the stable abstract page',()=>{const c=citation({...item,doi:null});expect(c.bibtex).not.toContain('doi =');expect(c.apa).toContain(landingUrl('42'));});
