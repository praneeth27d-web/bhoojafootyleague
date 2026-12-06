import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export type PickedAward = "glove" | "wall";
export type AwardPick = { season: number; award: PickedAward; rank: number; player_id: string };
/** Admin-picked player ids in rank order (1–4), per award. */
export type SeasonPicks = Record<PickedAward, string[]>;

export const awardPicksKey = ["award-picks"] as const;

export function picksForSeason(all: AwardPick[], season: number): SeasonPicks {
  const of = (award: PickedAward) => all.filter((p) => p.season === season && p.award === award).sort((a, b) => a.rank - b.rank).map((p) => p.player_id);
  return { glove: of("glove"), wall: of("wall") };
}

export function useAwardPicks() {
  const qc = useQueryClient();
  const { data, refetch } = useQuery({
    queryKey: awardPicksKey,
    queryFn: async () => {
      const { data, error } = await supabase.from("season_award_picks").select("season,award,rank,player_id");
      if (error) throw error;
      return (data ?? []) as AwardPick[];
    },
  });
  useEffect(() => {
    const ch = supabase.channel("award-picks").on("postgres_changes", { event: "*", schema: "public", table: "season_award_picks" }, () => void qc.invalidateQueries({ queryKey: awardPicksKey })).subscribe();
    return () => { void supabase.removeChannel(ch); };
  }, [qc]);
  return { picks: data ?? [], refetch };
}
