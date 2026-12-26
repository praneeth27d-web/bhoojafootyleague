import { useMemo } from "react";
import { useClubs } from "./club-data";
import { useLeague } from "./league-data";
import type { RankingData } from "./power-rankings";

/** Everything Power Rankings need for the season being viewed, shared by its page and match previews. */
export function useRankingData(): RankingData {
  const { players, transfers, allMatches, season } = useLeague();
  const { teams } = useClubs();
  return useMemo(
    () => ({ season, clubs: teams.map((t) => t.slug), players, transfers, matches: allMatches }),
    [season, teams, players, transfers, allMatches],
  );
}
