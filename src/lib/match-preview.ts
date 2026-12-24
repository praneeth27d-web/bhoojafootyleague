import { marketValueAmount, squadValueStats } from "./market-value";
import { computeStandings, type Match, type Player, type Team } from "./league";
import { formMatches, playerForm } from "./player-form";
import { seasonFinishes } from "./season-outcomes";
import { completedTeamMatches } from "./team-form";

const RECENT = 5;

/** This season's and last season's matches: what a preview counts as recent. */
export const previewMatches = (all: Match[], season: number) => formMatches(all, [], season, season);

const ordinal = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : ({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[n % 10] ?? "th"}`;

export type ClubPreview = {
  slug: string;
  /** The club's last five results, newest first. */
  recent: Match[];
  scored: number | null;
  conceded: number | null;
  squadValue: number;
  topFiveValue: number;
};

export function clubPreview(slug: string, squad: Player[], matches: Match[]): ClubPreview {
  const recent = completedTeamMatches(matches, slug).slice(0, RECENT);
  const average = (goals: (m: Match) => number) => (recent.length ? recent.reduce((sum, m) => sum + goals(m), 0) / recent.length : null);
  const value = squadValueStats(squad);
  return {
    slug,
    recent,
    scored: average((m) => (m.homeSlug === slug ? m.homeGoals : m.awayGoals) ?? 0),
    conceded: average((m) => (m.homeSlug === slug ? m.awayGoals : m.homeGoals) ?? 0),
    squadValue: value.total,
    topFiveValue: value.superAverage,
  };
}

/**
 * Where a club stands: its league position once the season has a result, before that how last season ended.
 * `rank` is only for comparing two clubs (lower is better) and is null when there is nothing to compare.
 */
export function clubStanding(slug: string, all: Match[], season: number, clubs: Team[], lastSeasonClubs: Team[]): { started: boolean; label: string; rank: number | null } {
  const league = all.filter((m) => m.season === season && !m.round);
  if (league.some((m) => m.status === "completed")) {
    const pos = computeStandings(league, clubs).find((r) => r.team.slug === slug)?.pos;
    return { started: true, label: pos ? ordinal(pos) : "–", rank: pos ?? null };
  }
  if (!lastSeasonClubs.some((c) => c.slug === slug)) return { started: false, label: "New club", rank: null };
  const last = all.filter((m) => m.season === season - 1);
  const finish = last.some((m) => m.status === "completed") ? seasonFinishes(last, lastSeasonClubs).get(slug) : undefined;
  if (!finish) return { started: false, label: "–", rank: null };
  const place = ["Champion", "Silver", "Bronze", "4th place"].indexOf(finish.playoff ?? "") + 1;
  if (place > 0) return { started: false, label: ["Champions", "2nd", "3rd", "4th"][place - 1]!, rank: place };
  return { started: false, label: ordinal(finish.leaguePos), rank: finish.leaguePos };
}

export type RecentStats = { played: number; goals: number; assists: number; potm: number };

/** A player's totals over their last five matches. A result with no scorers recorded is skipped, as it says nothing about them. */
export function recentStats(playerId: string, matches: Match[]): RecentStats {
  const recorded = matches.filter((m) => m.goals.length > 0 || (m.homeGoals ?? 0) + (m.awayGoals ?? 0) === 0);
  const entries = playerForm(playerId, recorded).slice(0, RECENT);
  const sum = (value: (e: (typeof entries)[number]) => number) => entries.reduce((total, e) => total + value(e), 0);
  return { played: entries.length, goals: sum((e) => e.goals), assists: sum((e) => e.assists), potm: sum((e) => Number(e.potm)) };
}

/** The players in the best form, by the same scoring as Player of the Tournament; market value settles ties and covers new players. */
export function playersToWatch(squad: Player[], matches: Match[], count = 2): { player: Player; stats: RecentStats }[] {
  const score = (s: RecentStats) => s.potm * 3 + s.goals + s.assists;
  return squad
    .map((player) => ({ player, stats: recentStats(player.id, matches) }))
    .sort((a, b) => score(b.stats) - score(a.stats) || marketValueAmount(b.player.marketValue) - marketValueAmount(a.player.marketValue) || a.player.name.localeCompare(b.player.name))
    .slice(0, count);
}
