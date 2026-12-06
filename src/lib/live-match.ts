import type { Match } from "./league";

export const HALF_MINUTES = 10;
export const ET_HALF_MINUTES = 5;

type Kick = { side: "home" | "away"; scored: boolean };

/** Penalty shootout score and state: 3 kicks each, then sudden death. */
export function shootoutState(kicks: Kick[] = []) {
  const home = kicks.filter((k) => k.side === "home");
  const away = kicks.filter((k) => k.side === "away");
  const hs = home.filter((k) => k.scored).length;
  const as = away.filter((k) => k.scored).length;
  const BEST_OF = 3;
  let decided = false;
  if (home.length <= BEST_OF && away.length <= BEST_OF) {
    decided = hs + (BEST_OF - home.length) < as || as + (BEST_OF - away.length) < hs;
  } else if (home.length === away.length) decided = hs !== as;
  const winner: "home" | "away" | null = decided ? (hs > as ? "home" : "away") : null;
  const next: "home" | "away" = home.length <= away.length ? "home" : "away";
  const suddenDeath = home.length >= BEST_OF && away.length >= BEST_OF && !decided;
  return { home: hs, away: as, homeKicks: home, awayKicks: away, decided, winner, next, suddenDeath };
}

/** Live score from recorded goals: own goals count for the opposing side. */
export function liveScore(match: Pick<Match, "goals" | "lineups" | "homeSlug" | "awaySlug">) {
  let home = 0;
  let away = 0;
  for (const g of match.goals) {
    const side =
      match.lineups.find((l) => l.playerId === g.scorerId)?.side ??
      (g.scorerTeamSlug === match.awaySlug ? "away" : "home");
    const forHome = g.isOwnGoal ? side === "away" : side === "home";
    if (forHome) home++;
    else away++;
  }
  return { home, away };
}

/** Elapsed match seconds (first half counts from 0, second half from 10:00). */
export function liveSeconds(
  period: Match["livePeriod"],
  startedAt: string | null,
  now: number,
): number {
  if (period === "half_time") return HALF_MINUTES * 60;
  if (period === "et_break") return HALF_MINUTES * 2 * 60;
  if (period === "et_half_time") return (HALF_MINUTES * 2 + ET_HALF_MINUTES) * 60;
  if (period === "penalties") return (HALF_MINUTES + ET_HALF_MINUTES) * 2 * 60;
  if (period === "full_time") return HALF_MINUTES * 2 * 60;
  const base = period === "second" ? HALF_MINUTES * 60 : period === "et_first" ? HALF_MINUTES * 2 * 60 : period === "et_second" ? (HALF_MINUTES * 2 + ET_HALF_MINUTES) * 60 : 0;
  if (!startedAt) return base;
  return base + Math.max(0, Math.floor((now - new Date(startedAt).getTime()) / 1000));
}

export function formatClock(seconds: number) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

/** Minute shown on events, e.g. 7 or "10+2". */
export function eventMinute(period: Match["livePeriod"], seconds: number): number {
  return Math.floor(seconds / 60) + 1;
}

export function periodLabel(period: Match["livePeriod"]) {
  const labels: Record<Match["livePeriod"], string> = { first: "1st half", half_time: "Half time", second: "2nd half", et_break: "Before extra time", et_first: "Extra time 1st half", et_half_time: "Extra time half time", et_second: "Extra time 2nd half", penalties: "Penalties", full_time: "Full time" };
  return labels[period];
}

/** Clock cap (seconds) where stoppage starts for a running period. */
export function periodCap(period: Match["livePeriod"]) {
  return period === "first" ? HALF_MINUTES * 60 : period === "second" ? HALF_MINUTES * 120 : period === "et_first" ? (HALF_MINUTES * 2 + ET_HALF_MINUTES) * 60 : (HALF_MINUTES + ET_HALF_MINUTES) * 120;
}
