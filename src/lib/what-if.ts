import { computeStandings, type Match, type StandingRow, type Team } from "./league";
import { liveScore } from "./live-match";
import { rateClubs, type ClubRating, type RankingData } from "./power-rankings";

/** Typed scores by match id. A side is null until a number is typed. */
export type Guess = { home: number | null; away: number | null };
export type Guesses = Record<string, Guess>;
/** `change` is places gained (or lost, below zero) against the real table. */
export type WhatIfRow = StandingRow & { change: number };

export const MOST_GOALS = 99;

/** A typed score as a whole number, or null when the box is empty. */
export function readGoals(text: string): number | null {
  const digits = text.replace(/\D/g, "").slice(0, 2);
  return digits === "" ? null : Math.min(MOST_GOALS, Number(digits));
}

const complete = (guess: Guess | undefined): guess is { home: number; away: number } => !!guess && guess.home !== null && guess.away !== null;

/** Matches a score can still be typed for. A finished match always keeps its real result. */
export const openMatches = (league: Match[]) => league.filter((m) => m.status !== "completed").sort((a, b) => a.matchday - b.matchday || Date.parse(a.date) - Date.parse(b.date));

/** Typed scores that count: both sides filled in, for a match that isn't over. */
export const countedGuesses = (league: Match[], guesses: Guesses) => openMatches(league).filter((m) => complete(guesses[m.id])).length;

/** The matches with typed scores counted as results. A match being played counts at its current score unless one is typed. */
function imagine(matches: Match[], guesses: Guesses): Match[] {
  return matches.map((m) => {
    if (m.status === "completed") return m;
    const guess = guesses[m.id];
    const score = complete(guess) ? guess : m.status === "live" ? liveScore(m) : null;
    return score ? { ...m, status: "completed" as const, homeGoals: score.home, awayGoals: score.away } : m;
  });
}

/** The league table with the typed scores added. A match being played counts at its current score unless one is typed. */
export function whatIfTable(league: Match[], teams: Team[], guesses: Guesses): WhatIfRow[] {
  const real = computeStandings(league, teams);
  // Before the first result everyone is level, so places gained would mean nothing.
  const started = league.some((m) => m.status === "completed");
  return computeStandings(imagine(league, guesses), teams).map((row) => ({ ...row, change: started ? real.find((r) => r.team.slug === row.team.slug)!.pos - row.pos : 0 }));
}

/** `change` is places gained and `ratingChange` points gained against today's Power Rankings. */
export type WhatIfRating = ClubRating & { change: number; ratingChange: number };

/** A day after every match, so typed scores for later matchdays count too. */
const SEASON_END = "9999-12-31";
const oneDecimal = (value: number) => Math.round(value * 10) / 10;

/** The Power Rankings with the typed league scores added. */
export function whatIfRankings(data: RankingData, guesses: Guesses): WhatIfRating[] {
  const real = rateClubs(data, SEASON_END);
  const inLeague = (m: Match) => m.season === data.season && !m.round;
  const matches = [...data.matches.filter((m) => !inLeague(m)), ...imagine(data.matches.filter(inLeague), guesses)];
  return rateClubs({ ...data, matches }, SEASON_END).map((club) => {
    const before = real.find((r) => r.slug === club.slug)!;
    // Compare the ratings as shown, so the change always adds up on screen.
    return { ...club, change: before.rank - club.rank, ratingChange: oneDecimal(oneDecimal(club.rating) - oneDecimal(before.rating)) };
  });
}
