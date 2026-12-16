import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import type { Creator } from '../../supabase/functions/_shared/publication';

export type Publication = {
  slug: string; kind: string; title: string; creators: Creator[]; abstract_text: string;
  session_name: string | null; doi: string | null; record_url: string | null;
  pdf_url: string | null; published_at: string | null; author_pdf_available: boolean;
};

export const authorPdfUrl = (slug: string) =>
  `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/public-abstract-file?slug=${encodeURIComponent(slug)}`;

export const publicationPdfUrl = (p: Publication) => p.author_pdf_available ? authorPdfUrl(p.slug) : p.pdf_url;

export function usePublishedAbstracts() {
  return useQuery({
    queryKey: ['published-abstracts'],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('get_public_abstracts');
      if (error) throw error;
      return (data ?? []).map(p => ({ ...p, creators: Array.isArray(p.creators) ? p.creators : [] })) as Publication[];
    },
  });
}
