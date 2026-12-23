import { useQuery } from "@tanstack/react-query";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import type { TotwPick } from "./team-of-week";

export const totwKey = ["team-of-week"] as const;

/** The table is newer than the generated database types. */
export const totwTable = () => (supabase as unknown as SupabaseClient).from("team_of_week_picks");

/** `available` is false until the database has somewhere to store the teams, or when they can't be read. */
export function useTeamOfWeek() {
  const { data, isPending, refetch } = useQuery({
    queryKey: totwKey,
    retry: false,
    queryFn: async () => {
      const { data, error } = await totwTable().select("season,matchday,slot,player_id,formation");
      return error ? { available: false, picks: [] } : { available: true, picks: (data ?? []) as TotwPick[] };
    },
  });
  return { picks: data?.picks ?? [], available: data?.available ?? false, loading: isPending, refetch };
}
