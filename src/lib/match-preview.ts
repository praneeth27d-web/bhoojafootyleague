import { marketValueAmount, squadValueStats } from "./market-value";
import type { Match, Player } from "./league";
import { playerForm } from "./player-form";
import { completedTeamMatches } from "./team-form";

const RECENT = 5;

/** This season's and last season's matches, so "last five" keeps rolling when a new season starts. */
export const previewMatches = (all: Match[], season: number): Match[] => all.filter((m) => m.season === season || m.season === season - 1);

export type ClubPreview = {
  slug: string;
  /** The club's last five results, newest first. */
  recent: Match[];
  scored: number | null;
  conceded: number | null;
  squadValue: number;
  averageValue: number;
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
    averageValue: value.average,
    topFiveValue: value.superAverage,
  };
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
