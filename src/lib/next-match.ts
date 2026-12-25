import type { Match } from "./league";

type Fixture = Pick<Match, "status" | "date" | "homeSlug" | "awaySlug">;

/** The club's matches that have not kicked off yet, soonest first. */
export function nextMatches<M extends Fixture>(matches: M[], teamSlug: string, count: number): M[] {
  return matches
    .filter((m) => m.status === "upcoming" && (m.homeSlug === teamSlug || m.awaySlug === teamSlug))
    .sort((a, b) => Date.parse(a.date) - Date.parse(b.date))
    .slice(0, count);
}

/** The club's earliest match that has not kicked off yet, or null when it has none. */
export const nextMatch = <M extends Fixture>(matches: M[], teamSlug: string): M | null => nextMatches(matches, teamSlug, 1)[0] ?? null;
