import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export type PublicationTimeline = {
  author_response_closes_at: string;
  abstracts_public_at: string;
  dois_public_at: string;
};

export function usePublicationTimeline() {
  return useQuery({
    queryKey: ['publication-timeline'],
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('get_publication_timeline');
      if (error) throw error;
      return (data?.[0] ?? null) as PublicationTimeline | null;
    },
  });
}
