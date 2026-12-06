import type { Match, Player } from "./league";
import { computeAwards, type AwardKey } from "./awards";

export const AWARD_ORDER: AwardKey[] = ["tournament", "boot", "playmaker", "crown", "glove", "wall"];
export const AWARD_TITLES: Record<AwardKey, string> = {
  tournament: "Player of the Tournament",
  boot: "Golden Boot",
  playmaker: "Golden Playmaker",
  crown: "Golden Crown",
  glove: "Golden Glove",
  wall: "Golden Wall",
};
const SHARED = new Set<AwardKey>(["boot", "playmaker", "crown"]);

export type AwardWin = { season: number; award: AwardKey; playerId: string };
export type AwardCounts = Record<AwardKey | "total", number>;

/**
 * Seasons whose awards are decided: Season 2 onward, with completed matches, and either
 * a later season exists or every match in it is completed.
 */
export function finishedSeasons(matches: Match[], latestSeason: number): number[] {
  const seasons = [...new Set(matches.map((m) => m.season))].filter((s) => s >= 2).sort((a, b) => a - b);
  return seasons.filter((s) => {
    const list = matches.filter((m) => m.season === s);
    if (!list.some((m) => m.status === "completed")) return false;
    return s < latestSeason || list.every((m) => m.status === "completed");
  });
}

/** Winners of one season: every tied leader for Boot, Playmaker and Crown; the top entry otherwise. */
export function seasonWinners(season: number, seasonPlayers: Player[], seasonMatches: Match[], picks?: { glove: string[]; wall: string[] }): AwardWin[] {
  const results = computeAwards(seasonPlayers, seasonMatches, picks);
  const wins: AwardWin[] = [];
  for (const award of AWARD_ORDER) {
    const list = results[award];
    const first = list[0];
    if (!first) continue;
    const leaders = SHARED.has(award) ? list.filter((e) => e.value === first.value) : [first];
    for (const l of leaders) wins.push({ season, award, playerId: l.player.id });
  }
  return wins;
}

export function countAwards(wins: AwardWin[]): Map<string, AwardCounts> {
  const map = new Map<string, AwardCounts>();
  for (const w of wins) {
    const c = map.get(w.playerId) ?? { tournament: 0, boot: 0, playmaker: 0, crown: 0, glove: 0, wall: 0, total: 0 };
    c[w.award] += 1;
    c.total += 1;
    map.set(w.playerId, c);
  }
  return map;
}
