import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import type { Creator } from '../../supabase/functions/_shared/publication';
export type Publication = { slug:string;kind:string;title:string;creators:Creator[];abstract_text:string;session_name:string|null;doi:string;record_url:string;pdf_url:string;published_at:string };
export function usePublishedAbstracts(){return useQuery({queryKey:['published-abstracts'],queryFn:async()=>{const {data,error}=await supabase.rpc('get_published_abstracts');if(error)throw error;return (data??[]).map(p=>({...p,creators:Array.isArray(p.creators)?p.creators:[]})) as Publication[];}});}
