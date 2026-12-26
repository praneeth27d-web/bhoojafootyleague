import { rosterForSeason, type SeasonRoster } from "./transfer-deals";

/** The first season that follows the season-squad rules below; Seasons 1 and 2 are kept exactly as they were. */
export const SQUAD_RULES_FROM_SEASON = 3;

/** The first season shown with the newer pages (Home, Records, Career, Summary and so on). Season 1's data is too thin. */
export const NEW_PAGES_FROM_SEASON = 2;

/**
 * Where a player's market value for a season is kept. The newest season they are registered in follows their profile;
 * an older season has its own saved value, so editing it must never touch the profile.
 */
export function marketValueStore(rosters: SeasonRoster[], playerId: string, season: number): { past: boolean; value: string | null } {
  const rows = rosters.filter((r) => r.player_id === playerId);
  const row = rows.find((r) => r.season === season);
  const past = row !== undefined && rows.some((r) => r.season > season);
  return { past, value: past ? row.market_value ?? null : null };
}

/** Until Season 3 the league winner went straight to the Final, and 2nd played 3rd over two legs. */
export const topSeedSkipsSemiFinal = (season: number) => season < 3;

export type PlayerProfileClub = {
  id: string;
  team_slug: string;
  captain: boolean;
  vice_captain: boolean;
  loan_from_slug?: string | null;
  loan_until?: string | null;
};

export type SeasonMembership = {
  teamSlug: string;
  captain: boolean;
  viceCaptain: boolean;
  loanFromSlug: string | null;
  loanUntil: string | null;
  /** False when the player exists but is not in any squad for the season. */
  inSquad: boolean;
};

/**
 * Resolves each player's club for a season. The season's squad record always decides the club and loan;
 * the player profile is only a fallback, because it can lag behind when a newer season exists.
 */
export function squadMembership(rosters: SeasonRoster[], season: number): (player: PlayerProfileClub) => SeasonMembership {
  const latest = Math.max(2, ...rosters.map((r) => r.season));
  const bySeason = new Map(rosterForSeason(rosters, season).map((r) => [r.player_id, r]));
  const current = season >= latest;
  return (player) => {
    const row = bySeason.get(player.id);
    return {
      teamSlug: row?.team_slug ?? player.team_slug,
      captain: current ? player.captain : (row?.captain ?? false),
      viceCaptain: current ? player.vice_captain : (row?.vice_captain ?? false),
      loanFromSlug: row?.loan_from_slug ?? (current && !row ? (player.loan_from_slug ?? null) : null),
      loanUntil: row?.loan_until ?? (current && !row ? (player.loan_until ?? null) : null),
      inSquad: season < SQUAD_RULES_FROM_SEASON || row !== undefined,
    };
  };
}

/** Who belongs to a season: everyone registered in it, or everyone who had joined by then when it has no squad records. */
export function registeredIn(rosters: SeasonRoster[], season: number): (player: { id: string; introduced_season?: number }) => boolean {
  const rows = new Set(rosters.filter((r) => r.season === season).map((r) => r.player_id));
  return (player) => (player.introduced_season ?? 1) <= season && (rows.size === 0 || rows.has(player.id));
}
