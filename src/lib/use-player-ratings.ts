import { useLeague, useLeagueRaw, type RawSnapshot } from "@/lib/league-data";
import { playerRatings, WEBS_FROM_SEASON } from "@/lib/player-web";
import { offencesIn } from "@/lib/season-discipline";
import { registeredIn } from "@/lib/squad-membership";

type Scope = number | "all";
/** Worked out once per league snapshot, however many places on a page ask. */
const cache = new WeakMap<RawSnapshot, Map<Scope, Map<string, number>>>();

/**
 * Web ratings, the same number the Player web card shows. Counts the season being viewed unless told another season,
 * or every season with webs together ("all"). Null until the player has enough games.
 */
export function usePlayerRatings(): (playerId: string, scope?: Scope) => number | null {
  const { allMatches, season } = useLeague();
  const raw = useLeagueRaw();
  return (playerId, scope = season) => {
    if (scope !== "all" && scope < WEBS_FROM_SEASON) return null;
    const saved = cache.get(raw) ?? new Map<Scope, Map<string, number>>();
    cache.set(raw, saved);
    let ratings = saved.get(scope);
    if (!ratings) {
      const players = raw.players
        .filter((p) => scope === "all" || registeredIn(raw.rosters ?? [], scope)(p))
        .map((p) => ({ id: p.id, position: p.position ?? null, ...offencesIn(p, scope) }));
      ratings = playerRatings(players, allMatches.filter((m) => (scope === "all" ? m.season >= WEBS_FROM_SEASON : m.season === scope)));
      saved.set(scope, ratings);
    }
    return ratings.get(playerId) ?? null;
  };
}
