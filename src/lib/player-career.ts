import { marketValueAmount } from "./market-value";
import { calculatePlayerStatistics } from "./player-statistics";
import type { SeasonRoster } from "./transfer-deals";

export type CareerSeason = { season: number; goals: number; assists: number; total: number; potm: number; saves: number | null };

type CareerData = Omit<Parameters<typeof calculatePlayerStatistics>[1], "matches"> & {
  matches: { id: string; season: number; status: string; potm_player_id: string | null }[];
  rosters?: SeasonRoster[];
};

/** Season 1's records are incomplete, so careers start from Season 2 like the other all-season totals. */
const FIRST_SEASON = 2;

/** Goals, assists and POTMs for every season a player was in a squad or played, newest first. */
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
      const stats: { goals: number; assists: number; potm: number; saves?: number | null } = calculatePlayerStatistics(playerId, { ...data, matches: data.matches.filter((m) => m.season === season) });
      return { season, goals: stats.goals, assists: stats.assists, total: stats.goals + stats.assists, potm: stats.potm, saves: stats.saves ?? null };
    });
}

export type CareerValue = { season: number; amount: number };

/**
 * A player's market value in every season they were registered, oldest first. Past seasons keep the value saved with
 * that season's squad; the newest one follows the profile. Season 1's saved values were copied from Season 2.
 */
export function careerValues(playerId: string, currentValue: string | null, rosters: SeasonRoster[]): CareerValue[] {
  const rows = rosters.filter((r) => r.player_id === playerId && r.season >= FIRST_SEASON).sort((a, b) => a.season - b.season);
  return rows.flatMap((row, index) => {
    const amount = marketValueAmount(index === rows.length - 1 ? currentValue : row.market_value ?? null);
    return amount > 0 ? [{ season: row.season, amount }] : [];
  });
}

/** Round, evenly spaced axis marks from zero to at least `highest`, e.g. 56 gives 0, 20, 40, 60. */
export function axisTicks(highest: number): number[] {
  if (!(highest > 0)) return [0];
  const rough = highest / 4;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = ([1, 2, 5, 10].find((n) => n * power >= rough * 0.999) ?? 10) * power;
  return Array.from({ length: Math.ceil((highest / step) * 0.999) + 1 }, (_, i) => i * step);
}
