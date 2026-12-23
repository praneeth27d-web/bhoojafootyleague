import { calculatePlayerStatistics } from "./player-statistics";
import type { SeasonRoster } from "./transfer-deals";

export type CareerSeason = { season: number; goals: number; assists: number; total: number; saves: number | null };

type CareerData = Omit<Parameters<typeof calculatePlayerStatistics>[1], "matches"> & {
  matches: { id: string; season: number; status: string; potm_player_id: string | null }[];
  rosters?: SeasonRoster[];
};

/** Season 1's records are incomplete, so careers start from Season 2 like the other all-season totals. */
const FIRST_SEASON = 2;

/** Goals and assists for every season a player was in a squad or played, newest first. */
export function playerCareer(playerId: string, data: CareerData): CareerSeason[] {
  const seasonOf = new Map(data.matches.map((m) => [m.id, m.season]));
  const seasons = new Set<number>();
  for (const row of data.rosters ?? []) if (row.player_id === playerId) seasons.add(row.season);
  for (const entry of data.lineups) {
    const season = seasonOf.get(entry.match_id);
    if (entry.player_id === playerId && !entry.is_replacement && season !== undefined) seasons.add(season);
  }
  return [...seasons]
    .filter((season) => season >= FIRST_SEASON)
    .sort((a, b) => b - a)
    .map((season) => {
      const stats: { goals: number; assists: number; saves?: number | null } = calculatePlayerStatistics(playerId, { ...data, matches: data.matches.filter((m) => m.season === season) });
      return { season, goals: stats.goals, assists: stats.assists, total: stats.goals + stats.assists, saves: stats.saves ?? null };
    });
}
