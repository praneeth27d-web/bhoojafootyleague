import { clubMeetings, meetingRecord } from "./head-to-head";
import type { Match, Player } from "./league";
import { marketValueAmount } from "./market-value";
import { completedTeamMatches, teamResult } from "./team-form";
import { transferHistory } from "./transfer-history";

export type FactPart = string | { club: string } | { player: { slug: string; name: string } };
export type MatchFact = { kind: "debut" | "meetings" | "run" | "old-club" | "scorer" | "goals"; parts: FactPart[] };

type FactData = {
  match: Match;
  /** Matches from every season. */
  all: Match[];
  home: Player[];
  away: Player[];
  transfers: Parameters<typeof transferHistory>[1];
  rosters: Parameters<typeof transferHistory>[2];
};

const MOST_FACTS = 4;
const WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
const word = (n: number) => WORDS[n] ?? String(n);
const goalsText = (n: number) => `${n} goal${n === 1 ? "" : "s"}`;

/** Clubs a player belonged to before the one they are at now. Loans don't count. */
function oldClubs(playerId: string, now: string, data: FactData): Set<string> {
  const { start, steps } = transferHistory(playerId, data.transfers, data.rosters);
  const clubs = new Set<string>(start ? [start.club] : []);
  for (const step of steps) if (step.kind !== "loan" && step.kind !== "loan_return") clubs.add(step.to);
  clubs.delete(now);
  return clubs;
}

/** Up to four short facts about an upcoming match, the most telling first. Only recorded results and transfers are used. */
export function matchFacts(data: FactData): MatchFact[] {
  const { match, all } = data;
  const sides = [{ slug: match.homeSlug, opponent: match.awaySlug, squad: data.home }, { slug: match.awaySlug, opponent: match.homeSlug, squad: data.away }];
  const facts: MatchFact[] = [];

  for (const { slug } of sides) {
    // Only the very next match can be a club's first, even though every later preview is open too.
    const earlier = all.some((m) => m.id !== match.id && m.status !== "completed" && (m.homeSlug === slug || m.awaySlug === slug) && Date.parse(m.date) < Date.parse(match.date));
    if (!earlier && completedTeamMatches(all, slug).length === 0) facts.push({ kind: "debut", parts: [{ club: slug }, " are playing their first BFL match."] });
  }

  const meetings = clubMeetings(match, all, true).filter((m) => m.status === "completed" && m.homeGoals != null && m.awayGoals != null);
  if (meetings.length === 0) {
    if (facts.length === 0) facts.push({ kind: "meetings", parts: ["These clubs have never met before."] });
  } else {
    const record = meetingRecord(match, meetings);
    const latest = meetings[0]!;
    const won = (slug: string) => meetings.findIndex((m) => teamResult(m, slug) !== "W");
    const runs = sides.map(({ slug }) => ({ slug, wins: won(slug) === -1 ? meetings.length : won(slug) })).sort((a, b) => b.wins - a.wins);
    const best = runs[0]!;
    if (best.wins >= 2) facts.push({ kind: "meetings", parts: [{ club: best.slug }, ` have won ${best.wins < meetings.length ? `the last ${word(best.wins)}` : best.wins === 2 ? "both" : `all ${word(best.wins)}`} meetings.`] });
    else if (record.homeWins !== record.awayWins) {
      const ahead = record.homeWins > record.awayWins;
      facts.push({ kind: "meetings", parts: [{ club: ahead ? match.homeSlug : match.awaySlug }, ` lead the meetings ${Math.max(record.homeWins, record.awayWins)}–${Math.min(record.homeWins, record.awayWins)}.`] });
    } else facts.push({ kind: "meetings", parts: [`They are level at ${word(record.homeWins)} win${record.homeWins === 1 ? "" : "s"} each.`] });
    if (meetings.length >= 2) {
      const average = meetings.reduce((sum, m) => sum + m.homeGoals! + m.awayGoals!, 0) / meetings.length;
      facts.push({ kind: "goals", parts: [`Their meetings average ${Math.round(average)} goals.`] });
    } else facts.push({ kind: "goals", parts: [`Their last meeting had ${goalsText(latest.homeGoals! + latest.awayGoals!)}.`] });
  }

  const run = sides.flatMap(({ slug }) => {
    const results = completedTeamMatches(all, slug).map((m) => teamResult(m, slug));
    const first = results[0];
    if (!first || first === "D") return [];
    const length = results.findIndex((r) => r !== first);
    return [{ slug, won: first === "W", length: length === -1 ? results.length : length }];
  }).filter((r) => r.length >= 3).sort((a, b) => b.length - a.length || Number(b.won) - Number(a.won))[0];
  if (run) facts.push({ kind: "run", parts: [{ club: run.slug }, ` have ${run.won ? "won" : "lost"} their last ${word(run.length)}.`] });

  const returning = sides.flatMap(({ slug, opponent, squad }) => squad.filter((p) => oldClubs(p.id, slug, data).has(opponent)).map((player) => ({ player, opponent })))
    .sort((a, b) => marketValueAmount(b.player.marketValue) - marketValueAmount(a.player.marketValue) || a.player.name.localeCompare(b.player.name));
  const [one, two] = returning;
  if (one && !two) facts.push({ kind: "old-club", parts: [{ player: one.player }, " faces his old club ", { club: one.opponent }, "."] });
  else if (one && two && returning.length === 2) {
    facts.push({ kind: "old-club", parts: one.opponent === two.opponent
      ? [{ player: one.player }, " and ", { player: two.player }, " face their old club ", { club: one.opponent }, "."]
      : [{ player: one.player }, " and ", { player: two.player }, " both face their old clubs."] });
  } else if (one) facts.push({ kind: "old-club", parts: [`${word(returning.length).replace(/^./, (c) => c.toUpperCase())} players face their old club, including `, { player: one.player }, "."] });

  const scorers = sides.flatMap(({ opponent, squad }) => squad.map((player) => ({
    player, opponent,
    goals: all.filter((m) => m.status === "completed" && (m.homeSlug === opponent || m.awaySlug === opponent)).reduce((sum, m) => {
      const entry = m.lineups.find((l) => l.playerId === player.id);
      if (!entry || entry.isReplacement || (entry.side === "home" ? m.homeSlug : m.awaySlug) === opponent) return sum;
      return sum + m.goals.filter((g) => g.scorerId === player.id && !g.isOwnGoal).length;
    }, 0),
  }))).sort((a, b) => b.goals - a.goals || a.player.name.localeCompare(b.player.name));
  const top = scorers[0];
  if (top && top.goals >= 3) facts.push({ kind: "scorer", parts: [{ player: top.player }, ` has ${goalsText(top.goals)} against `, { club: top.opponent }, "."] });

  const order: MatchFact["kind"][] = ["debut", "meetings", "run", "old-club", "scorer", "goals"];
  return facts.sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind)).slice(0, MOST_FACTS);
}
