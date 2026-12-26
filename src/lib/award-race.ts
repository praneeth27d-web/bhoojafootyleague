import type { Match } from "./league";

export const RACES = ["tournament", "boot", "playmaker", "crown"] as const;
export type RaceKey = (typeof RACES)[number];
export type RacePlayer = { id: string; name: string; slug: string; teamSlug: string };
type Totals = { goals: number; assists: number; potm: number };
export type RaceStage = { label: string; short: string; matches: Match[] };
export type Contender = {
  player: RacePlayer;
  place: number;
  value: number;
  /** How far behind the leader. */
  behind: number;
  /** Places gained since the stage before, or 0 for someone who wasn't in the race yet. */
  change: number;
  /** League matches the player's club still has to play. */
  left: number;
  /** The running total: 0 at the start, then after each stage. */
  history: number[];
  totals: Totals;
};

/** Counted the same way as on the Awards page. */
export const raceValue = (race: RaceKey, t: Totals) => (race === "boot" ? t.goals : race === "playmaker" ? t.assists : race === "crown" ? t.goals + t.assists : t.potm * 3 + t.goals + t.assists);

const LEADERS = 5;
const MOST_SHOWN = 8;

/** Finished matches grouped by matchday, then by playoff round. */
export function raceStages(matches: Match[]): RaceStage[] {
  const finished = matches.filter((m) => m.status === "completed");
  const days = [...new Set(finished.filter((m) => !m.round).map((m) => m.matchday))].sort((a, b) => a - b);
  const playoffs = finished.filter((m) => m.round).sort((a, b) => Date.parse(a.date) - Date.parse(b.date));
  return [
    ...days.map((day) => ({ label: `Matchday ${day}`, short: `MD${day}`, matches: finished.filter((m) => !m.round && m.matchday === day) })),
    ...[...new Set(playoffs.map((m) => m.round!))].map((round) => ({ label: round, short: round, matches: playoffs.filter((m) => m.round === round) })),
  ];
}

/** What a player did in some matches. Replacement games and own goals don't count, as in Player Stats. */
function totalsIn(playerId: string, matches: Match[]): Totals {
  const totals = { goals: 0, assists: 0, potm: 0 };
  for (const m of matches) {
    if (m.lineups.some((l) => l.playerId === playerId && l.isReplacement)) continue;
    for (const g of m.goals) {
      if (g.isOwnGoal) continue;
      if (g.scorerId === playerId) totals.goals++;
      if (g.assistId === playerId) totals.assists++;
    }
    if (m.potmId === playerId) totals.potm++;
  }
  return totals;
}

/** The top five for an award, plus anyone level with fifth. `matches` is the whole season, playoffs included. */
export function awardRace(race: RaceKey, players: RacePlayer[], matches: Match[]): Contender[] {
  const stages = raceStages(matches);
  const runners = players.map((player) => {
    const totals = { goals: 0, assists: 0, potm: 0 };
    let before = totals;
    const history = [0];
    for (const stage of stages) {
      before = { ...totals };
      const extra = totalsIn(player.id, stage.matches);
      totals.goals += extra.goals;
      totals.assists += extra.assists;
      totals.potm += extra.potm;
      history.push(raceValue(race, totals));
    }
    return { player, totals, history, value: history.at(-1)!, previous: history.at(-2) ?? 0, potm: totals.potm, potmBefore: before.potm };
  });
  // Player of the Tournament goes to more POTMs when level, so only the other awards can be shared.
  const rank = (value: number, potm: number, key: "value" | "previous", potmKey: "potm" | "potmBefore") =>
    1 + runners.filter((r) => r[key] > value || (race === "tournament" && r[key] === value && r[potmKey] > potm)).length;
  const ranked = runners.filter((r) => r.value > 0)
    .map((r) => ({ ...r, place: rank(r.value, r.potm, "value", "potm") }))
    .sort((a, b) => a.place - b.place || a.player.name.localeCompare(b.player.name));
  const best = ranked[0]?.value ?? 0;
  return ranked.filter((r) => r.place <= LEADERS).slice(0, MOST_SHOWN).map((r) => ({
    player: r.player, place: r.place, value: r.value, behind: best - r.value, totals: r.totals, history: r.history,
    change: r.previous > 0 ? rank(r.previous, r.potmBefore, "previous", "potmBefore") - r.place : 0,
    left: matches.filter((m) => !m.round && m.status !== "completed" && (m.homeSlug === r.player.teamSlug || m.awaySlug === r.player.teamSlug)).length,
  }));
}
