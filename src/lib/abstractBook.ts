import { PDFDocument, StandardFonts } from 'pdf-lib';
import type { Publication } from '@/hooks/usePublishedAbstracts';
export async function abstractBook(items: Publication[], progress:(n:number)=>void){
 const doc=await PDFDocument.create();const font=await doc.embedFont(StandardFonts.Helvetica);
 let page=doc.addPage([595.28,841.89]),y=790;
 const write=(text:string,size=11)=>{const printable=text.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^\x20-\x7e]/g,'-');let row='';for(const word of printable.split(/\s+/)){if(font.widthOfTextAtSize(row+' '+word,size)>505&&row){if(y<60){page=doc.addPage([595.28,841.89]);y=790;}page.drawText(row,{x:44,y,size,font});y-=size+8;row=word;}else row+=(row?' ':'')+word;}if(y<60){page=doc.addPage([595.28,841.89]);y=790;}page.drawText(row,{x:44,y,size,font});y-=size+10;};
 write('AIinRT2027 - Abstract book',22);write('Utrecht - 1-2 April 2027');y-=20;
 const accepted=items.filter(p=>p.kind!=='book').sort((a,b)=>a.kind.localeCompare(b.kind)||a.slug.localeCompare(b.slug,undefined,{numeric:true}));
 for(const p of accepted){write(`${p.slug} | ${p.kind} | ${p.title}`);write('DOI: '+p.doi,9);}
 for(let i=0;i<accepted.length;i++){const p=accepted[i];const u=new URL(p.pdf_url);if(!['https://zenodo.org','https://sandbox.zenodo.org'].includes(u.origin))throw new Error('Unexpected archive PDF address.');const r=await fetch(u);if(!r.ok)throw new Error('Could not download '+p.title);const pdf=await PDFDocument.load(await r.arrayBuffer());for(const page of await doc.copyPages(pdf,pdf.getPageIndices()))doc.addPage(page);progress(i+1);}
 return new Blob([await doc.save() as Uint8Array<ArrayBuffer>],{type:'application/pdf'});
}
