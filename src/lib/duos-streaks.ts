import type { FormEntry } from "./player-form";
import { completedTeamMatches, teamResult } from "./team-form";
import type { Match } from "./league";

export type Duo = { assistId: string; scorerId: string; goals: number };

/** Who sets up whom, most goals first. Like every other total, matches played as a replacement don't count. */
export function lethalDuos(matches: Match[]): Duo[] {
  const duos = new Map<string, Duo>();
  for (const match of matches) {
    if (match.status !== "completed") continue;
    const replacements = new Set(match.lineups.filter((l) => l.isReplacement).map((l) => l.playerId));
    for (const goal of match.goals) {
      if (goal.isOwnGoal || !goal.assistId || replacements.has(goal.scorerId) || replacements.has(goal.assistId)) continue;
      const key = `${goal.assistId}>${goal.scorerId}`;
      const duo = duos.get(key) ?? { assistId: goal.assistId, scorerId: goal.scorerId, goals: 0 };
      duo.goals++;
      duos.set(key, duo);
    }
  }
  return [...duos.values()].sort((a, b) => b.goals - a.goals || a.assistId.localeCompare(b.assistId) || a.scorerId.localeCompare(b.scorerId));
}

/** The teammate a player combines with most, counting goals set up in both directions. */
export function bestPartner(duos: Duo[], playerId: string): { partnerId: string; goals: number } | null {
  const totals = new Map<string, number>();
  for (const duo of duos) {
    const partner = duo.assistId === playerId ? duo.scorerId : duo.scorerId === playerId ? duo.assistId : null;
    if (partner) totals.set(partner, (totals.get(partner) ?? 0) + duo.goals);
  }
  const best = [...totals].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];
  return best ? { partnerId: best[0], goals: best[1] } : null;
}

/** How many entries in a row, newest first, pass the test. */
function run<T>(list: T[], test: (item: T) => boolean): number {
  const stop = list.findIndex((item) => !test(item));
  return stop === -1 ? list.length : stop;
}

/** A club's active runs in the given matches: wins, unbeaten and clean sheets. */
export function clubStreaks(matches: Match[], teamSlug: string): string[] {
  const played = completedTeamMatches(matches, teamSlug);
  const wins = run(played, (m) => teamResult(m, teamSlug) === "W");
  const unbeaten = run(played, (m) => teamResult(m, teamSlug) !== "L");
  const cleanSheets = run(played, (m) => (m.homeSlug === teamSlug ? m.awayGoals : m.homeGoals) === 0);
  return [
    ...(wins >= 2 ? [`${wins} wins in a row`] : []),
    ...(unbeaten >= 3 && unbeaten > wins ? [`Unbeaten in ${unbeaten} matches`] : []),
    ...(cleanSheets >= 2 ? [`${cleanSheets} clean sheets in a row`] : []),
  ];
}

/** A player's active runs over the matches they played, newest first: scoring and Player of the Match. */
export function playerStreaks(form: FormEntry[]): string[] {
  const scoring = run(form, (f) => f.goals > 0);
  const potm = run(form, (f) => f.potm);
  return [
    ...(scoring >= 2 ? [`Scored in ${scoring} matches in a row`] : []),
    ...(potm >= 2 ? [potm === 2 ? "Back-to-back Player of the Match" : `Player of the Match ${potm} times in a row`] : []),
  ];
}
