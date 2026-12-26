import { liveScore } from "./live-match";
import type { Match } from "./league";

export type Moment = { kind: "goal" | "yellow" | "red" | "second_yellow_red" | "earned" | "missed" | "shootout_miss"; side: "home" | "away"; playerName: string | null };
export type LiveSnapshot = { live: boolean; home: number; away: number; kicks: { side: "home" | "away"; scored: boolean }[]; cards: Match["cards"]; penalties: Match["penaltyEvents"] };

export function liveSnapshot(match: Match): LiveSnapshot {
  const live = match.status === "live";
  const score = live ? liveScore(match) : { home: match.homeGoals ?? 0, away: match.awayGoals ?? 0 };
  return { live, ...score, kicks: match.shootout ?? [], cards: match.cards, penalties: match.penaltyEvents };
}

/** At most this many pop-ups play in a row, so a phone waking up doesn't replay the whole match. */
const MOST_AT_ONCE = 3;

/** What happened between two looks at a match. Undone events never count, and nothing plays unless it was live. */
export function newMoments(before: LiveSnapshot, after: LiveSnapshot): Moment[] {
  if (!before.live) return [];
  const moments: Moment[] = [];
  for (const side of ["home", "away"] as const) {
    for (let n = before[side]; n < after[side]; n++) moments.push({ kind: "goal", side, playerName: null });
  }
  const seenCards = new Set(before.cards.map((c) => c.id));
  for (const card of after.cards) if (!seenCards.has(card.id)) moments.push({ kind: card.cardType, side: card.side, playerName: card.playerName });
  const seenPenalties = new Set(before.penalties.map((p) => p.id));
  for (const event of after.penalties) {
    // Who saved it or gave it away is only for the stats: the penalty itself already had its pop-up.
    if (seenPenalties.has(event.id) || event.eventType === "saved" || event.eventType === "conceded") continue;
    moments.push({ kind: event.eventType, side: event.side, playerName: event.playerName });
  }
  for (const kick of after.kicks.slice(before.kicks.length)) moments.push({ kind: kick.scored ? "goal" : "shootout_miss", side: kick.side, playerName: null });
  return moments.slice(-MOST_AT_ONCE);
}
