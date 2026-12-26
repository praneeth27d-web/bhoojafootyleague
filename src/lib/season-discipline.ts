export type Offences = { warnings: number; matchesBanned: number };

const NONE: Offences = { warnings: 0, matchesBanned: 0 };
/** Profiles store one running total per player. These all came from Season 2, so anything above them belongs to a later season. */
const SEASON_2: Record<string, Offences> = {
  advitya: { warnings: 2, matchesBanned: 0 },
  kiyansh: { warnings: 1, matchesBanned: 0 },
  rishik: { warnings: 1, matchesBanned: 2 },
  ritwik: { warnings: 1, matchesBanned: 0 },
};

const totals = (player: { warnings: number | null; matches_banned: number | null }): Offences => ({ warnings: player.warnings ?? 0, matchesBanned: player.matches_banned ?? 0 });

/** A player's warnings and matches banned in one season, or in every season together. */
export function offencesIn(player: { slug: string; warnings: number | null; matches_banned: number | null }, season: number | "all"): Offences {
  const total = totals(player);
  if (season === "all") return total;
  const before = SEASON_2[player.slug] ?? NONE;
  if (season < 2) return NONE;
  if (season === 2) return before;
  return { warnings: Math.max(0, total.warnings - before.warnings), matchesBanned: Math.max(0, total.matchesBanned - before.matchesBanned) };
}

/** The running total to store when the league admin types Season 3 numbers. */
export function offencesToStore(slug: string, typed: Offences): { warnings: number; matches_banned: number } {
  const before = SEASON_2[slug] ?? NONE;
  return { warnings: before.warnings + typed.warnings, matches_banned: before.matchesBanned + typed.matchesBanned };
}
