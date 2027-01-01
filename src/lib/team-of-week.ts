import { calculatePlayerStatistics } from "./player-statistics";

/** One of the five places in a team. `matchday` is the first of the two matchdays, or 0 for the Team of the Season. */
export type TotwPick = { season: number; matchday: number; slot: number; player_id: string; formation: string };
export type TotwStats = { goals: number; assists: number; saves?: number | null };

export const SEASON_TEAM = 0;

type WindowMatch = { season: number; matchday: number; round?: string | null };

/** First matchday of every pair (1 & 2, 2 & 3, …) where the season has fixtures on both. */
export function totwWindows(matches: WindowMatch[], season: number): number[] {
  const days = new Set(matches.filter((m) => m.season === season && !m.round).map((m) => m.matchday));
  return [...days].filter((day) => days.has(day + 1)).sort((a, b) => a - b);
}

export const totwLabel = (matchday: number) => (matchday === SEASON_TEAM ? "Team of the Season" : `Matchdays ${matchday} & ${matchday + 1}`);

type RawData = Omit<Parameters<typeof calculatePlayerStatistics>[1], "matches"> & { matches: (WindowMatch & { id: string; status: string; potm_player_id: string | null })[] };

/** A player's goals and assists in a team's two matchdays, or across the whole season for the Team of the Season. */
export function totwStats(playerId: string, raw: RawData, season: number, matchday: number): TotwStats {
  const matches = raw.matches.filter((m) => m.season === season && (matchday === SEASON_TEAM || (!m.round && (m.matchday === matchday || m.matchday === matchday + 1))));
  const { goals, assists } = calculatePlayerStatistics(playerId, { ...raw, matches });
  return { goals, assists };
}

export function teamPicks(picks: TotwPick[], season: number, matchday: number): TotwPick[] {
  return picks.filter((p) => p.season === season && p.matchday === matchday).sort((a, b) => a.slot - b.slot);
}

/** Times a player made a Team of the Week. The Team of the Season is not counted. */
export function totwAppearances(picks: TotwPick[], playerId: string, season: number | "all"): number {
  return picks.filter((p) => p.player_id === playerId && p.matchday !== SEASON_TEAM && (season === "all" || p.season === season)).length;
}
