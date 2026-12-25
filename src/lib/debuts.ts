import type { Match } from "./league";
import { SQUAD_RULES_FROM_SEASON } from "./squad-membership";

/**
 * Players making their first appearance for a club they are new to. Replacements never count, and neither does anyone
 * who was in the club's squad in an earlier season, because older appearances are not all recorded.
 */
export function debutants(match: Match, all: Match[], rosters: { season: number; player_id: string; team_slug: string }[]): Set<string> {
  const found = new Set<string>();
  if (match.season < SQUAD_RULES_FROM_SEASON) return found;
  const clubOf = (m: Match, side: "home" | "away") => (side === "home" ? m.homeSlug : m.awaySlug);
  const kickOff = Date.parse(match.date);
  for (const entry of match.lineups) {
    if (entry.isReplacement || (entry.role === "substitute" && !entry.played)) continue;
    const club = clubOf(match, entry.side);
    if (rosters.some((r) => r.season < match.season && r.player_id === entry.playerId && r.team_slug === club)) continue;
    const before = all.some((m) => m.id !== match.id && m.status !== "upcoming" && Date.parse(m.date) < kickOff
      && m.lineups.some((l) => l.playerId === entry.playerId && l.played && !l.isReplacement && clubOf(m, l.side) === club));
    if (!before) found.add(entry.playerId);
  }
  return found;
}
