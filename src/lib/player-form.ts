import type { Match } from "./league";
import { teamResult } from "./team-form";

export type FormEntry = {
  match: Match;
  opponentSlug: string;
  goalsFor: number;
  goalsAgainst: number;
  goals: number;
  assists: number;
  potm: boolean;
  result: "W" | "D" | "L";
};

/** Matches that count towards form: from Season 3 last season's are included too; earlier seasons keep league matches only. */
export function formMatches(allMatches: Match[], leagueMatches: Match[], season: number, fromSeason: number): Match[] {
  return season >= fromSeason ? allMatches.filter((m) => m.season === season || m.season === season - 1) : leagueMatches;
}

/** Completed matches the player actually played (replacement games excluded), newest first. Own goals don't count as goals. */
export function playerForm(playerId: string, matches: Match[]): FormEntry[] {
  return matches
    .filter((m) => m.status === "completed")
    .flatMap((m) => {
      const entry = m.lineups.find((l) => l.playerId === playerId && l.played && !l.isReplacement);
      if (!entry) return [];
      const home = entry.side === "home";
      return [{
        match: m,
        opponentSlug: home ? m.awaySlug : m.homeSlug,
        goalsFor: (home ? m.homeGoals : m.awayGoals) ?? 0,
        goalsAgainst: (home ? m.awayGoals : m.homeGoals) ?? 0,
        goals: m.goals.filter((g) => g.scorerId === playerId && !g.isOwnGoal).length,
        assists: m.goals.filter((g) => g.assistId === playerId && !g.isOwnGoal).length,
        potm: m.potmId === playerId,
        result: teamResult(m, home ? m.homeSlug : m.awaySlug),
      }];
    })
    .sort((a, b) => b.match.date.localeCompare(a.match.date));
}
