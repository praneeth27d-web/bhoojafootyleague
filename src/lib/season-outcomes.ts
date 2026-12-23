import { shootoutState } from "./live-match";
import { computeStandings, type Match, type Team } from "./league";

const done = (m: Match) => m.status === "completed" && m.homeGoals != null && m.awayGoals != null;
const pairKey = (m: Match) => [m.homeSlug, m.awaySlug].sort().join("|");

/** Two-legged tie info: the other leg of the same season, round and pair of clubs. */
export function legInfo(match: Match, all: Match[]): { firstLeg: Match | null; aggregate: { home: number; away: number } | null } {
  if (!match.round) return { firstLeg: null, aggregate: null };
  const legs = all.filter((m) => m.season === match.season && m.round === match.round && pairKey(m) === pairKey(match))
    .sort((a, b) => a.date.localeCompare(b.date));
  if (legs.length !== 2 || legs[1]!.id !== match.id) return { firstLeg: null, aggregate: null };
  const first = legs[0]!;
  if (!done(first)) return { firstLeg: null, aggregate: null };
  if (!done(match)) return { firstLeg: first, aggregate: null };
  const goalsFor = (m: Match, slug: string) => (m.homeSlug === slug ? m.homeGoals! : m.awayGoals!);
  return { firstLeg: first, aggregate: { home: goalsFor(match, match.homeSlug) + goalsFor(first, match.homeSlug), away: goalsFor(match, match.awaySlug) + goalsFor(first, match.awaySlug) } };
}

/** Leg number (1 or 2) when the match is one of a two-legged tie, otherwise null. */
export function legNumber(match: Match, all: Match[]): 1 | 2 | null {
  if (!match.round) return null;
  const legs = all.filter((m) => m.season === match.season && m.round === match.round && pairKey(m) === pairKey(match))
    .sort((a, b) => a.date.localeCompare(b.date));
  if (legs.length !== 2) return null;
  return legs[0]!.id === match.id ? 1 : 2;
}

export type TieState = { level: boolean; total: { home: number; away: number } | null; leg: 1 | 2 | null; waitingForFirstLeg: boolean };

/**
 * Whether a knockout tie is level at the current score, so it can go to extra time and penalties. A single match uses
 * its own score, a second leg uses the total over both legs, and a first leg never goes to extra time.
 */
export function tieState(match: Match, score: { home: number; away: number }, all: Match[]): TieState {
  if (!match.round) return { level: false, total: null, leg: null, waitingForFirstLeg: false };
  const leg = legNumber(match, all);
  if (leg === null) return { level: score.home === score.away, total: null, leg, waitingForFirstLeg: false };
  if (leg === 1) return { level: false, total: null, leg, waitingForFirstLeg: false };
  const { firstLeg } = legInfo(match, all);
  if (!firstLeg) return { level: false, total: null, leg, waitingForFirstLeg: true };
  const before = (slug: string) => (firstLeg.homeSlug === slug ? firstLeg.homeGoals : firstLeg.awayGoals) ?? 0;
  const total = { home: score.home + before(match.homeSlug), away: score.away + before(match.awaySlug) };
  return { level: total.home === total.away, total, leg, waitingForFirstLeg: false };
}

const winnerOf = (m: Match) => {
  if (m.homeGoals === m.awayGoals && m.shootout?.length) {
    const s = shootoutState(m.shootout);
    if (s.home !== s.away) return s.home > s.away ? m.homeSlug : m.awaySlug;
  }
  return m.homeGoals! >= m.awayGoals! ? m.homeSlug : m.awaySlug;
};
const loserOf = (m: Match) => (winnerOf(m) === m.homeSlug ? m.awaySlug : m.homeSlug);
export const isThirdPlace = (round: string | null | undefined) => !!round && /3rd|third/i.test(round);

export type SeasonFinish = { leaguePos: number; points: number; playoff: string | null };

/** League position for every club, plus playoff finish once the season's Final is completed. */
export function seasonFinishes(seasonMatches: Match[], clubs: Team[]): Map<string, SeasonFinish> {
  const table = computeStandings(seasonMatches.filter((m) => !m.round), clubs);
  const out = new Map<string, SeasonFinish>();
  table.forEach((r, i) => out.set(r.team.slug, { leaguePos: i + 1, points: r.points, playoff: null }));
  const final = seasonMatches.find((m) => m.round === "Final" && done(m));
  if (!final) return out;
  const set = (slug: string, label: string) => { const f = out.get(slug); if (f) f.playoff = label; };
  set(winnerOf(final), "Champion");
  set(loserOf(final), "Silver");
  const third = seasonMatches.find((m) => isThirdPlace(m.round) && done(m));
  if (third) { set(winnerOf(third), "Bronze"); set(loserOf(third), "4th place"); }
  else {
    const finalists = new Set([final.homeSlug, final.awaySlug]);
    const semis = [...new Set(seasonMatches.filter((m) => m.round === "Semi-Final").flatMap((m) => [m.homeSlug, m.awaySlug]))]
      .filter((s) => !finalists.has(s)).sort((a, b) => (out.get(a)?.leaguePos ?? 99) - (out.get(b)?.leaguePos ?? 99));
    semis.forEach((s, i) => set(s, i === 0 ? "Bronze" : "4th place"));
  }
  for (const f of out.values()) if (!f.playoff) f.playoff = "Did not reach playoffs";
  return out;
}

