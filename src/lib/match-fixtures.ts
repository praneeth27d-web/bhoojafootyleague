import type { Match } from "./league";

type FixtureFilters = {
  team?: string | undefined;
  status?: "all" | Match["status"] | undefined;
  matchday?: number | undefined;
};

/** Public schedules include both league and knockout matches in kickoff order. */
export function filterFixtures<T extends Pick<Match, "homeSlug" | "awaySlug" | "status" | "round" | "matchday" | "date">>(
  matches: T[],
  filters: FixtureFilters = {},
): T[] {
  return matches.filter((match) =>
    (!filters.team || match.homeSlug === filters.team || match.awaySlug === filters.team) &&
    (!filters.status || filters.status === "all" || match.status === filters.status) &&
    (!filters.matchday || (!match.round && match.matchday === filters.matchday)),
  ).sort((a, b) => Date.parse(a.date) - Date.parse(b.date));
}