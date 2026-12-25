import { shootoutState } from "./live-match";
import type { Match, Team } from "./league";
import { isThirdPlace, legNumber, seasonFinishes } from "./season-outcomes";
import { tieWinner } from "./bracket";

export type MatchResult = {
  kind: "win" | "draw" | "champions";
  /** The club being celebrated; null for a draw. */
  winner: string | null;
  title: string;
  detail: string;
};

const done = (m: Match) => m.status === "completed" && m.homeGoals != null && m.awayGoals != null;
const pair = (m: Match) => [m.homeSlug, m.awaySlug].sort().join("|");

/** What the full-time animation says. Null until the match is over and has a score. */
export function matchResult(match: Match, all: Match[], teamName: (slug: string) => string): MatchResult | null {
  if (!done(match)) return null;
  const { homeSlug, awaySlug, round } = match;
  const [home, away] = [match.homeGoals!, match.awayGoals!];
  const score = `${teamName(homeSlug)} ${home}–${away} ${teamName(awaySlug)}`;
  const pens = shootoutState(match.shootout);
  const shootout = pens.home !== pens.away ? `${Math.max(pens.home, pens.away)}–${Math.min(pens.home, pens.away)} on penalties` : null;
  const secondLeg = legNumber(match, all) === 2;

  if (secondLeg) {
    // Over two legs the club that goes through is celebrated, even if it lost on the day.
    const legs = all.filter((m) => m.season === match.season && m.round === round && pair(m) === pair(match)).sort((a, b) => Date.parse(a.date) - Date.parse(b.date));
    const winner = tieWinner(legs);
    if (winner) {
      const loser = winner === homeSlug ? awaySlug : homeSlug;
      const total = (slug: string) => legs.reduce((sum, m) => sum + (m.homeSlug === slug ? m.homeGoals! : m.awayGoals!), 0);
      const aggregate = `${total(winner)}–${total(loser)} on aggregate${total(winner) === total(loser) && shootout ? `, ${shootout}` : ""}`;
      if (round === "Final") return { kind: "champions", winner, title: `${teamName(winner)} are champions!`, detail: aggregate };
      return { kind: "win", winner, title: round === "Semi-Final" ? `${teamName(winner)} reach the Final!` : `${teamName(winner)} win!`, detail: aggregate };
    }
  }

  const winner = home !== away ? (home > away ? homeSlug : awaySlug) : shootout ? (pens.home > pens.away ? homeSlug : awaySlug) : null;
  if (!winner) return { kind: "draw", winner: null, title: "It's a draw!", detail: score };
  const detail = home === away && shootout ? `${score}, ${shootout}` : score;
  const firstLeg = legNumber(match, all) === 1;
  if (round === "Final" && !firstLeg) return { kind: "champions", winner, title: `${teamName(winner)} are champions!`, detail };
  if (round === "Semi-Final" && !firstLeg) return { kind: "win", winner, title: `${teamName(winner)} reach the Final!`, detail };
  if (isThirdPlace(round)) return { kind: "win", winner, title: `${teamName(winner)} finish 3rd!`, detail };
  return { kind: "win", winner, title: `${teamName(winner)} win!`, detail };
}

/** Matches that were live at the last look and are over now, so opening the page never replays old results. */
export function justFinished<M extends Pick<Match, "id" | "status" | "homeGoals" | "awayGoals">>(before: ReadonlySet<string>, matches: M[]): M[] {
  return matches.filter((m) => before.has(m.id) && m.status === "completed" && m.homeGoals != null && m.awayGoals != null);
}

export type RouteStep = { id: string; label: string; opponent: string | null; score: string | null };

/** The champions of a finished season and how they got there, or null while the Final is still to be won. */
export function seasonChampions(seasonMatches: Match[], clubs: Team[]): { slug: string; final: Match; leaguePos: number; points: number; route: RouteStep[] } | null {
  const finals = seasonMatches.filter((m) => m.round === "Final");
  if (finals.length === 0 || !finals.every(done)) return null;
  const champion = [...seasonFinishes(seasonMatches, clubs)].find(([, f]) => f.playoff === "Champion");
  if (!champion) return null;
  const [slug, finish] = champion;
  const route = seasonMatches
    .filter((m) => m.round && done(m) && (m.homeSlug === slug || m.awaySlug === slug))
    .sort((a, b) => Date.parse(a.date) - Date.parse(b.date))
    .map((m) => {
      const home = m.homeSlug === slug;
      const leg = legNumber(m, seasonMatches);
      const pens = shootoutState(m.shootout);
      const kicks = pens.home !== pens.away ? ` (${home ? pens.home : pens.away}–${home ? pens.away : pens.home} pens)` : "";
      return { id: m.id, label: `${m.round}${leg ? `, leg ${leg}` : ""}`, opponent: home ? m.awaySlug : m.homeSlug, score: `${home ? m.homeGoals : m.awayGoals}–${home ? m.awayGoals : m.homeGoals}${kicks}` };
    });
  return { slug, final: finals.sort((a, b) => Date.parse(a.date) - Date.parse(b.date)).at(-1)!, leaguePos: finish.leaguePos, points: finish.points, route };
}
