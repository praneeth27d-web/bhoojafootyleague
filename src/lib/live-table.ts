import { computeStandings, type Match, type StandingRow, type Team } from "./league";
import { liveScore } from "./live-match";

export type LiveRow = StandingRow & {
  /** Places gained (or lost, below zero) compared with the table before these matches kicked off. */
  change: number;
  /** The club's match in progress, with its own goals first. */
  playing: { matchId: string; opponent: string; goalsFor: number; goalsAgainst: number } | null;
};

/** The league table as it stands with every match in progress counted at its current score, or null when none is. */
export function liveTable(leagueMatches: Match[], teams: Team[]): LiveRow[] | null {
  const live = leagueMatches.filter((m) => m.status === "live");
  if (live.length === 0) return null;
  const scores = new Map(live.map((m) => [m.id, liveScore(m)]));
  const official = computeStandings(leagueMatches, teams);
  // Before the first result everyone is level, so places gained would mean nothing.
  const started = leagueMatches.some((m) => m.status === "completed");
  const counted = leagueMatches.map((m) => {
    const score = scores.get(m.id);
    return score ? { ...m, status: "completed" as const, homeGoals: score.home, awayGoals: score.away } : m;
  });
  return computeStandings(counted, teams).map((row) => {
    const slug = row.team.slug;
    const match = live.find((m) => m.homeSlug === slug || m.awaySlug === slug);
    const score = match && scores.get(match.id)!;
    const home = match?.homeSlug === slug;
    return {
      ...row,
      change: started ? official.find((o) => o.team.slug === slug)!.pos - row.pos : 0,
      playing: match && score ? { matchId: match.id, opponent: home ? match.awaySlug : match.homeSlug, goalsFor: home ? score.home : score.away, goalsAgainst: home ? score.away : score.home } : null,
    };
  });
}
