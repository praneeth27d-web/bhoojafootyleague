import { useMemo } from "react";
import { useClubs } from "./club-data";
import { useLeague, useLeagueRaw } from "./league-data";
import { averageValue } from "./market-value";
import type { RankingData } from "./power-rankings";

/** Everything Power Rankings need for the season being viewed, shared by its page and match previews. */
export function useRankingData(): RankingData {
  const { players, transfers, allMatches, season } = useLeague();
  const { teams } = useClubs();
  const { rosters } = useLeagueRaw();
  return useMemo(() => {
    const lastSeason = (rosters ?? []).filter((r) => r.season === season - 1);
    return {
      season, clubs: teams.map((t) => t.slug), players: players.map((p) => ({ ...p, inSquad: p.inSquad ?? false })), transfers, matches: allMatches,
      lastSeasonValues: new Map(teams.map((t) => [t.slug, averageValue(lastSeason.filter((r) => r.team_slug === t.slug).map((r) => ({ marketValue: r.market_value ?? null })))])),
    };
  }, [season, teams, players, transfers, allMatches, rosters]);
}
