import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { z } from 'npm:zod@4';
import { PDFDocument, StandardFonts } from 'npm:pdf-lib@1.17.1';
import { canRelease, depositionMetadata } from '../_shared/publication.ts';

const Schema = z.object({
  action: z.enum(['dry_run','prepare','publish','permission']), environment: z.enum(['sandbox','production']).default('sandbox'),
  abstractId: z.string().uuid().optional(), publicationId: z.string().uuid().optional(),
  community: z.string().regex(/^[a-zA-Z0-9_-]{1,100}$/).optional(),
  rightsConfirmed: z.boolean().optional(), confirmPermanent: z.boolean().optional(),
  invited: z.object({ slug: z.string().regex(/^invited-[a-z0-9-]{1,90}$/), title: z.string().min(3).max(500), abstract_text: z.string().min(20).max(20000), creators: z.array(z.object({ name: z.string().min(2).max(200), affiliation: z.string().max(300).optional() })).min(1).max(30), file_path: z.string().max(300).optional() }).optional(),
  book: z.object({ file_path: z.string().min(1).max(300) }).optional(),
});
const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), {status,headers:{...corsHeaders,'Content-Type':'application/json'}});
const check = (error: unknown) => { if(error) throw new Error('The publication record could not be saved. Please retry.'); };
// Standard PDF font does not support all Unicode. Archival metadata preserves the original names.
const printable = (s:string) => s.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^\x20-\x7e\n]/g,'-');
async function coverPdf(item:any, original?: Uint8Array) {
  const doc = await PDFDocument.create(); const font = await doc.embedFont(StandardFonts.Helvetica);
  let page = doc.addPage([595.28,841.89]), y=790;
  const line = (txt:string,size=11) => { if(y<60){page=doc.addPage([595.28,841.89]);y=790;} page.drawText(txt,{x:44,y,size,font});y-=size+7; };
  const wrap=(txt:string,size=11)=> { for(const para of printable(txt).split('\n')) { let row=''; for(const word of para.split(/\s+/)){ if(font.widthOfTextAtSize(`${row} ${word}`,size)>505 && row){line(row,size);row=word;} else row+=(row?' ':'')+word;} line(row,size); } };
  wrap('AIinRT2027 | Utrecht | 1-2 April 2027',12);y-=15;wrap(item.title,18);y-=12;
  wrap(item.creators.map((c:any)=>`${c.name}${c.affiliation?' - '+c.affiliation:''}`).join('\n'));y-=12;
  wrap(`DOI: ${item.doi}`);wrap('https://doi.org/'+item.doi);wrap('License: Creative Commons Attribution 4.0 (CC BY 4.0)');y-=18;
  if(!original) wrap(item.abstract_text);
  else {const input=await PDFDocument.load(original);for(const p of await doc.copyPages(input,input.getPageIndices()))doc.addPage(p);}
  doc.setTitle(item.title);doc.setAuthor(item.creators.map((c:any)=>c.name).join(', '));
  return await doc.save();
}
Deno.serve(async req=>{
  if(req.method==='OPTIONS')return new Response('ok',{headers:corsHeaders});
  if(req.method!=='POST')return json({error:'Use POST.'},405);
  let lockedId:string|null=null;
  let admin:any;
  try{
    const auth=req.headers.get('Authorization'); if(!auth?.startsWith('Bearer '))return json({error:'Sign in as an admin.'},401);
    const url=Deno.env.get('SUPABASE_URL');const anon=Deno.env.get('SUPABASE_ANON_KEY');const key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if(!url||!anon||!key)return json({error:'Publication service is unavailable.'},503);
    const caller=createClient(url,anon,{global:{headers:{Authorization:auth}}});
    const {data:user,error:authErr}=await caller.auth.getUser();if(authErr||!user.user)return json({error:'Sign in again.'},401); const uid=user.user.id;
    admin=createClient(url,key);
    const {data:roles,error:roleErr}=await admin.from('user_roles').select('role').eq('user_id',uid).eq('role','admin');
    if(roleErr||!roles?.length)return json({error:'Only admins manage DOI publication.'},403);
    const parsed=Schema.safeParse(await req.json().catch(()=>null)); if(!parsed.success)return json({error:'Invalid publication request.'},400);const b=parsed.data;
    const base=b.environment==='sandbox'?'https://sandbox.zenodo.org':'https://zenodo.org';
    const token=Deno.env.get(b.environment==='sandbox'?'ZENODO_SANDBOX_TOKEN':'ZENODO_TOKEN');
    const {data:cfg,error:cfgErr}=await admin.from('app_config').select('review_closes_at').eq('id',true).single();check(cfgErr);
    const {data:existing,error:listErr}=await admin.from('abstract_publications').select('*').eq('environment',b.environment);check(listErr);
    if(b.action==='dry_run'){
      const {data:decisions,error:dErr}=await admin.from('abstract_decisions').select('abstract_id,decision,confirmed_at,abstract:abstracts(id,title,abstract_number,status)').in('decision',['oral','poster','online']).not('confirmed_at','is',null);check(dErr);
      const eligible=[];
      for(const d of decisions??[]){const a=d.abstract;if(!a||a.status==='withdrawn'||a.id==='00000000-0000-4000-a000-000000000001')continue;
        const {data:own,error:oErr}=await admin.rpc('is_own_abstract_any',{_abstract_id:a.id,_uids:[uid]});check(oErr);if(own)continue;
        eligible.push({id:a.id,title:a.title,number:a.abstract_number,kind:d.decision,publication:existing?.find((p:any)=>p.abstract_id===a.id)??null});}
      return json({environment:b.environment,configured:!!token,reviewClosesAt:cfg.review_closes_at,reviewClosed:canRelease(cfg.review_closes_at,Date.now(),true,true),eligible,publications:existing});
    }
    let item=b.publicationId?(existing??[]).find((p:any)=>p.id===b.publicationId):null;
    let accepted=true;
    const abstractId=b.abstractId??item?.abstract_id;
    if(abstractId){
      const {data:own,error:oErr}=await admin.rpc('is_own_abstract_any',{_abstract_id:abstractId,_uids:[uid]});check(oErr);if(own)return json({error:'The other admin must manage your abstract.'},403);
      const {data:d,error:dErr}=await admin.from('abstract_decisions').select('decision,confirmed_at,decided_by,confirmed_by,abstract:abstracts(id,abstract_number,title,background,methods,results,conclusion,file_path,status,topic:topics!abstracts_topic_id_fkey(name),authors:abstract_authors(name,affiliation,author_order))').eq('abstract_id',abstractId).single();check(dErr);
      const {data:decisionOwn,error:decisionOwnError}=await admin.rpc('is_own_abstract_any',{_abstract_id:abstractId,_uids:[uid,d?.decided_by,d?.confirmed_by].filter(Boolean)});check(decisionOwnError);
      if(decisionOwn)return json({error:'An independent admin must decide and confirm this abstract before publication.'},403);
      const a=d?.abstract;accepted=!!d?.confirmed_at&&['oral','poster','online'].includes(d.decision)&&a?.status!=='withdrawn';
      if(!accepted||!a||!a.abstract_number)return json({error:'Only numbered, confirmed accepted abstracts can receive a DOI.'},400);
      item=item??(existing??[]).find((p:any)=>p.abstract_id===abstractId);
      if(item&&item.status!=='published'&&item.kind!==d.decision)return json({error:'The accepted format changed after DOI preparation. Check the existing draft before release.'},409);
      if(!item){const {data:response}=await admin.from('abstract_decision_responses').select('publication_consent,responded_by,responded_at').eq('abstract_id',abstractId).maybeSingle();const {data:row,error}=await admin.from('abstract_publications').insert({abstract_id:abstractId,source_key:abstractId,environment:b.environment,kind:d.decision,slug:String(a.abstract_number),title:a.title,creators:[...(a.authors??[])].sort((x:any,y:any)=>x.author_order-y.author_order).map((x:any)=>({name:x.name,...(x.affiliation?{affiliation:x.affiliation}:{})})),abstract_text:[a.background,a.methods,a.results,a.conclusion].filter(Boolean).join('\n\n'),session_name:a.topic?.name,source_file_path:a.file_path,rights_confirmed:response?.publication_consent===true,permission_confirmed_by:response?.publication_consent===true?response.responded_by:null,permission_confirmed_at:response?.publication_consent===true?response.responded_at:null}).select('*').single();check(error);item=row;}
    }else if(!item&&b.action==='prepare'&&b.invited){
      const i=b.invited;item=(existing??[]).find((p:any)=>p.source_key===i.slug);
      if(!item){const {data:row,error}=await admin.from('abstract_publications').insert({source_key:i.slug,environment:b.environment,kind:'invited',slug:i.slug,title:i.title,creators:i.creators,abstract_text:i.abstract_text,source_file_path:i.file_path??null}).select('*').single();check(error);item=row;}
    }else if(!item&&b.action==='prepare'&&b.book){
      item=(existing??[]).find((p:any)=>p.source_key==='abstract-book');
      if(!item){const published=(existing??[]).filter((p:any)=>p.status==='published'&&p.kind!=='book');if(!published.length)return json({error:'Publish accepted abstracts before preparing the book.'},400);
        const {data:row,error}=await admin.from('abstract_publications').insert({source_key:'abstract-book',environment:b.environment,kind:'book',slug:'abstract-book',title:'AIinRT2027 — Abstract book',creators:[{name:'AIinRT2027 Scientific Organizing Committee'}],abstract_text:`Accepted talks, physical posters, online posters and invited talks from AIinRT2027, Utrecht, 1–2 April 2027. ${published.length} abstract records.`,source_file_path:b.book.file_path}).select('*').single();check(error);item=row;}
    }
    if(!item||item.environment!==b.environment)return json({error:'Publication not found.'},404);
    if(item.status==='published')return json({publication:item,alreadyPublished:true});
    if(b.action==='permission'){
      const {data:row,error}=await admin.from('abstract_publications').update({rights_confirmed:b.rightsConfirmed===true,permission_confirmed_by:b.rightsConfirmed?uid:null,permission_confirmed_at:b.rightsConfirmed?new Date().toISOString():null}).eq('id',item.id).select('*').single();check(error);return json({publication:row});
    }
    if(!token)return json({error:`Add the ${b.environment} Zenodo token before preparing DOIs.`},503);
    if(b.action==='publish'&&(!canRelease(cfg.review_closes_at,Date.now(),item.rights_confirmed,accepted)||!b.confirmPermanent))return json({error:'Publication requires the review deadline to have passed, explicit permission, an accepted decision and your release confirmation.'},400);
    if(b.action==='publish'&&item.status!=='ready')return json({error:'Prepare the DOI and PDF before publishing.'},400);
    if(b.action==='prepare'&&item.status==='ready')return json({publication:item});
    const {data:claim,error:clErr}=await admin.from('abstract_publications').update({status:'preparing',error:null}).eq('id',item.id).in('status',['draft','ready','error']).select('id').maybeSingle();check(clErr);if(!claim)return json({error:'This publication is being prepared. Please wait.'},409);lockedId=item.id;
    const zen=async(path:string,method='GET',body?:unknown)=>{const r=await fetch(`${base}/api${path}`,{method,headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});if(!r.ok){console.error('Zenodo request failed',r.status);throw new Error(`Zenodo returned ${r.status}. Check the token scopes and publication metadata.`);}return await r.json();};
    let deposit=item.zenodo_id?await zen(`/deposit/depositions/${item.zenodo_id}`):null;
    if(deposit?.submitted){
      const recordId=deposit.record_id??deposit.id;
      const recordUrl=`${base}/records/${recordId}`;
      const {data:row,error}=await admin.from('abstract_publications').update({status:'published',doi:deposit.doi??item.doi,record_url:recordUrl,pdf_url:`${recordUrl}/files/${encodeURIComponent('AIinRT2027-'+item.slug+'.pdf')}?download=1`,published_at:deposit.modified??new Date().toISOString(),error:null}).eq('id',item.id).select('*').single();check(error);lockedId=null;return json({publication:row,alreadyPublished:true});
    }
    if(b.action==='prepare'){
      if(!deposit){deposit=await zen('/deposit/depositions','POST',{});const {error}=await admin.from('abstract_publications').update({zenodo_id:deposit.id}).eq('id',item.id);check(error);}
      deposit=await zen(`/deposit/depositions/${deposit.id}`,'PUT',{metadata:depositionMetadata(item,b.community??item.community_id)});
      const doi=deposit.metadata?.prereserve_doi?.doi;if(!doi)throw new Error('Zenodo did not reserve a DOI.');item.doi=doi;
      const {error:reservedError}=await admin.from('abstract_publications').update({doi,community_id:b.community??item.community_id}).eq('id',item.id);check(reservedError);
      let original:Uint8Array|undefined;
      if(item.source_file_path){const bucket=item.abstract_id?'abstracts':'publication-files';
        if(!item.abstract_id&&!item.source_file_path.startsWith(`${uid}/`))throw new Error('Use a PDF you uploaded for this publication.');
        if(item.abstract_id){const {data:src,error:sErr}=await admin.from('abstracts').select('submitted_by,file_path').eq('id',item.abstract_id).single();check(sErr);if(!src?.file_path||src.file_path!==item.source_file_path||!src.file_path.startsWith(`${src.submitted_by}/`)||src.file_path.includes('..'))throw new Error('The abstract PDF must be stored in the submitter\'s own folder.');}
        const {data:file,error}=await admin.storage.from(bucket).download(item.source_file_path);if(error||!file)throw new Error('The source PDF could not be read.');original=new Uint8Array(await file.arrayBuffer());
      }else if(item.abstract_id)throw new Error('Upload the abstract PDF before preparing its DOI.');
      const bytes=await coverPdf(item,original);
      const bucketUrl=new URL(deposit.links.bucket);if(bucketUrl.origin!==base||!bucketUrl.pathname.startsWith('/api/files/'))throw new Error('Zenodo returned an unexpected upload address.');
      const uploaded=await fetch(`${bucketUrl}/${encodeURIComponent('AIinRT2027-'+item.slug+'.pdf')}`,{method:'PUT',headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/octet-stream'},body:bytes});if(!uploaded.ok){const details=await uploaded.text();console.error('Zenodo PDF upload failed',uploaded.status,details.slice(0,1000));throw new Error(`Zenodo PDF upload failed (${uploaded.status}).`);}
      const {data:row,error}=await admin.from('abstract_publications').update({status:'ready',doi,community_id:b.community??item.community_id,prepared_at:new Date().toISOString(),error:null}).eq('id',item.id).select('*').single();check(error);lockedId=null;return json({publication:row});
    }
    // Re-read the remote state: if a previous response was lost, do not publish twice.
    if(!deposit.submitted){await zen(`/deposit/depositions/${item.zenodo_id}`,'PUT',{metadata:depositionMetadata(item,b.community??item.community_id)});deposit=await zen(`/deposit/depositions/${item.zenodo_id}/actions/publish`,'POST');}
    const recordId=deposit.record_id??deposit.id;const recordUrl=`${base}/records/${recordId}`;
    const {data:row,error}=await admin.from('abstract_publications').update({status:'published',doi:deposit.doi??item.doi,record_url:recordUrl,pdf_url:`${recordUrl}/files/${encodeURIComponent('AIinRT2027-'+item.slug+'.pdf')}?download=1`,published_at:new Date().toISOString(),error:null}).eq('id',item.id).select('*').single();check(error);lockedId=null;return json({publication:row});
  }catch(e){const message=e instanceof Error?e.message:'Publication failed.';if(lockedId&&admin)await admin.from('abstract_publications').update({status:'error',error:message}).eq('id',lockedId);return json({error:message},500);}
});
