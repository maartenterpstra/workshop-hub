import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export type PublicSlot = {
  session_id: string; kind: "oral" | "poster" | "online"; slot_position: number | null;
  start_time: string | null; end_time: string | null; title: string; presenter: string | null; presenter_affiliation: string | null; on_behalf_of: string | null;
  authors: { name: string; affiliation: string | null }[] | null; doi: string | null; publication_slug: string | null;
};

export async function fetchPublicSchedule(): Promise<PublicSlot[]> {
  const { data, error } = await supabase.rpc("get_public_programme");
  if (error) { console.error("Schedule unavailable", error); return []; }
  return (data ?? []) as PublicSlot[];
}

/** Accepted talks and posters; empty until the SOC publishes the schedule. */
export function usePublicSchedule() {
  const [slots, setSlots] = useState<PublicSlot[]>([]);
  useEffect(() => { fetchPublicSchedule().then(setSlots); }, []);
  return slots;
}
