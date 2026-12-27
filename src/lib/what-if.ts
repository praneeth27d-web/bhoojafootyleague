import { computeStandings, type Match, type StandingRow, type Team } from "./league";
import { liveScore } from "./live-match";
import { squadValueStats } from "./market-value";
import { matchDay, rateClubs, type ClubRating, type RankedPlayer, type RankingData, type RankingTransfer } from "./power-rankings";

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

/** A pretend transfer. With a swap player, that player goes the other way. Fees are left out: they never change a rating. */
export type WhatIfDeal = { playerId: string; toSlug: string; swapPlayerId: string | null };
type Movable = Pick<RankedPlayer, "id" | "teamSlug" | "inSquad">;

/** Whether a deal can still happen with today's squads. A real transfer recorded meanwhile can make it impossible. */
export function possibleDeal(players: Movable[], deal: WhatIfDeal): boolean {
  const player = players.find((p) => p.id === deal.playerId);
  if (!player?.inSquad || !deal.toSlug || player.teamSlug === deal.toSlug) return false;
  if (!deal.swapPlayerId) return true;
  const swap = players.find((p) => p.id === deal.swapPlayerId);
  return !!swap?.inSquad && swap.id !== player.id && swap.teamSlug === deal.toSlug;
}

/** Everyone in a deal. A player can only be in one, so deals never depend on each other and any can be removed. */
export const playersInDeals = (deals: WhatIfDeal[]) => new Set(deals.flatMap((d) => (d.swapPlayerId ? [d.playerId, d.swapPlayerId] : [d.playerId])));

/** The players at their clubs once the deals are done. The real players are never changed. */
export function applyDeals<T extends Movable>(players: T[], deals: WhatIfDeal[]): T[] {
  const club = new Map<string, string>();
  for (const deal of deals.filter((d) => possibleDeal(players, d))) {
    club.set(deal.playerId, deal.toSlug);
    if (deal.swapPlayerId) club.set(deal.swapPlayerId, players.find((p) => p.id === deal.playerId)!.teamSlug);
  }
  return players.map((p) => (club.has(p.id) ? { ...p, teamSlug: club.get(p.id)! } : p));
}

export type ValueChange = { slug: string; average: { before: number; after: number }; superAverage: { before: number; after: number } };

/** Average and super value, before and after, of every club in a deal. */
export function dealValues(players: RankedPlayer[], deals: WhatIfDeal[]): ValueChange[] {
  const done = deals.filter((d) => possibleDeal(players, d));
  const slugs = [...new Set(done.flatMap((d) => [players.find((p) => p.id === d.playerId)!.teamSlug, d.toSlug]))];
  const moved = applyDeals(players, done);
  const values = (list: RankedPlayer[], slug: string) => squadValueStats(list.filter((p) => p.inSquad && p.teamSlug === slug));
  return slugs.map((slug) => {
    const [before, after] = [values(players, slug), values(moved, slug)];
    return { slug, average: { before: before.average, after: after.average }, superAverage: { before: before.superAverage, after: after.superAverage } };
  });
}

/** Deals happen after every result and real transfer so far, so past matches are still judged with the squads that played them. */
function withDeals(data: RankingData, deals: WhatIfDeal[]): RankingData {
  const done = deals.filter((d) => possibleDeal(data.players, d));
  if (done.length === 0) return data;
  const played = data.matches.filter((m) => m.season === data.season && m.status === "completed").map(matchDay);
  const latest = [...played, ...data.transfers.map((t) => t.date)].sort().at(-1);
  const date = latest ? new Date(Date.parse(`${latest}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10) : "0001-01-01";
  const pretend: RankingTransfer[] = done.map((d) => ({
    id: `what-if-${d.playerId}`, playerId: d.playerId, fromSlug: data.players.find((p) => p.id === d.playerId)!.teamSlug, toSlug: d.toSlug, date,
    dealType: d.swapPlayerId ? "swap" : "cash", swapPlayerId: d.swapPlayerId,
  }));
  return { ...data, players: applyDeals(data.players, done), transfers: [...pretend, ...data.transfers] };
}

/** The Power Rankings with the typed league scores and pretend transfers added. */
export function whatIfRankings(data: RankingData, guesses: Guesses, deals: WhatIfDeal[] = []): WhatIfRating[] {
  const real = rateClubs(data, SEASON_END);
  const inLeague = (m: Match) => m.season === data.season && !m.round;
  const matches = [...data.matches.filter((m) => !inLeague(m)), ...imagine(data.matches.filter(inLeague), guesses)];
  return rateClubs({ ...withDeals(data, deals), matches }, SEASON_END).map((club) => {
    const before = real.find((r) => r.slug === club.slug)!;
    // Compare the ratings as shown, so the change always adds up on screen.
    return { ...club, change: before.rank - club.rank, ratingChange: oneDecimal(oneDecimal(club.rating) - oneDecimal(before.rating)) };
  });
}
