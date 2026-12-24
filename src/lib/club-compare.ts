import type { AwardWin } from "./award-history";
import { clubsForSeason, type Club } from "./clubs";
import type { Match } from "./league";
import { season1Playoff, season1Table } from "./season1";
import { seasonFinishes } from "./season-outcomes";

/** The seasons a club won each medal in, from its playoff finish as shown on its History tab. */
export type Trophies = { gold: number[]; silver: number[]; bronze: number[] };

export function clubTrophies(slug: string, matches: Match[], clubs: Club[]): Trophies {
  const trophies: Trophies = { gold: [], silver: [], bronze: [] };
  const add = (season: number, finish: string | null | undefined) => {
    if (finish === "Champion") trophies.gold.push(season);
    else if (finish === "Silver") trophies.silver.push(season);
    else if (finish === "Bronze") trophies.bronze.push(season);
  };
  for (const season of [...new Set(matches.map((m) => m.season))].sort((a, b) => a - b)) {
    if (season === 1) {
      if (season1Table.some((r) => r.slug === slug)) add(1, season1Playoff(slug, matches.find((m) => m.season === 1 && m.round === "Final")));
    } else add(season, seasonFinishes(matches.filter((m) => m.season === season), clubsForSeason(clubs, season)).get(slug)?.playoff);
  }
  return trophies;
}

/** Awards won by a club's players while they were at the club: each win counts for that season's squad. */
export function clubAwards(slug: string, wins: AwardWin[], rosters: { season: number; player_id: string; team_slug: string }[]): AwardWin[] {
  return wins.filter((w) => rosters.some((r) => r.season === w.season && r.player_id === w.playerId && r.team_slug === slug));
}
