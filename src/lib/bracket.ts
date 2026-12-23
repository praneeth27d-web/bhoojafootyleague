import { shootoutState } from "./live-match";
import { isThirdPlace } from "./season-outcomes";
import type { Match } from "./league";

/** One club's place in a tie. Without a club, `label` says who will fill it. */
export type BracketSide = { slug: string | null; label: string; seed: number | null; legs: (number | null)[]; total: number | null; pens: number | null };
export type BracketTie = {
  id: "semi1" | "semi2" | "final" | "third";
  title: string;
  sides: [BracketSide, BracketSide];
  legs: Match[];
  /** The match a tap opens: the live or next leg, otherwise the last one. */
  open: Match | null;
  winner: string | null;
  loser: string | null;
};
export type Bracket = { semis: [BracketTie, BracketTie]; final: BracketTie; third: BracketTie };

const done = (m: Match) => m.status === "completed" && m.homeGoals != null && m.awayGoals != null;
const has = (m: Match, slug: string) => m.homeSlug === slug || m.awaySlug === slug;
const goalsFor = (m: Match, slug: string) => (done(m) ? ((m.homeSlug === slug ? m.homeGoals : m.awayGoals) ?? null) : null);
const pair = (m: Match) => [m.homeSlug, m.awaySlug].sort().join("|");
const ordinal = (n: number) => `${n}${n === 1 ? "st" : n === 2 ? "nd" : n === 3 ? "rd" : "th"}`;

function pensFor(m: Match | undefined, slug: string): number | null {
  if (!m?.shootout?.length) return null;
  const s = shootoutState(m.shootout);
  return m.homeSlug === slug ? s.home : s.away;
}

/** Winner over one or two legs, then on penalties; null while it is unfinished or level. */
export function tieWinner(legs: Match[]): string | null {
  const first = legs[0];
  if (!first || !legs.every(done)) return null;
  const [a, b] = [first.homeSlug, first.awaySlug];
  const total = (slug: string) => legs.reduce((sum, m) => sum + (goalsFor(m, slug) ?? 0), 0);
  const last = legs.at(-1);
  const difference = total(a) - total(b) || (pensFor(last, a) ?? 0) - (pensFor(last, b) ?? 0);
  return difference > 0 ? a : difference < 0 ? b : null;
}

/** `positions` is the finished league order (best first), or empty while the league is still being played. */
export function buildBracket(playoffs: Match[], positions: string[]): Bracket {
  const byDate = [...playoffs].sort((a, b) => Date.parse(a.date) - Date.parse(b.date));
  const seedOf = (slug: string) => (positions.includes(slug) ? positions.indexOf(slug) + 1 : null);
  const finalLegs = byDate.filter((m) => m.round === "Final");
  const thirdLegs = byDate.filter((m) => isThirdPlace(m.round));

  const tie = (id: BracketTie["id"], title: string, legs: Match[], waiting: [string | null, string | null], labels: [string, string], decided?: string | null): BracketTie => {
    const first = legs[0];
    let slugs: [string | null, string | null] = first ? [first.homeSlug, first.awaySlug] : waiting;
    const [x, y] = slugs;
    // Better league position goes on top.
    if (x && y && (seedOf(x) ?? 99) > (seedOf(y) ?? 99)) slugs = [y, x];
    const side = (slug: string | null, label: string): BracketSide => {
      const scores = slug ? legs.map((m) => goalsFor(m, slug)) : [];
      const played = scores.filter((g): g is number => g !== null);
      return { slug, label, seed: slug ? seedOf(slug) : null, legs: scores, total: played.length > 0 ? played.reduce((sum, g) => sum + g, 0) : null, pens: slug ? pensFor(legs.at(-1), slug) : null };
    };
    const winner = tieWinner(legs) ?? decided ?? null;
    const loser = winner && first ? (first.homeSlug === winner ? first.awaySlug : first.homeSlug) : null;
    const open = legs.find((m) => m.status === "live") ?? legs.find((m) => m.status === "upcoming") ?? legs.at(-1) ?? null;
    return { id, title, sides: [side(slugs[0], labels[0]), side(slugs[1], labels[1])], legs, open, winner, loser };
  };

  // Semi-finals: 1st v 4th on top, 2nd v 3rd below. Clubs already in the Final must have won theirs.
  const semiMatches = byDate.filter((m) => m.round === "Semi-Final");
  const groups = [...new Set(semiMatches.map(pair))].map((key) => semiMatches.filter((m) => pair(m) === key)).slice(0, 2);
  const isTop = (legs: Match[]) => !!legs[0] && [positions[0], positions[3]].some((slug) => !!slug && has(legs[0]!, slug));
  let top = groups.find(isTop);
  let bottom = groups.find((g) => g !== top);
  if (!top && groups.length === 2) { top = groups[0]; bottom = groups[1]; }
  if (!top && groups.length === 1 && positions.length === 0) { top = groups[0]; bottom = undefined; }
  const inFinal = (legs: Match[] | undefined) => {
    const first = legs?.[0];
    const final = finalLegs[0];
    return first && final ? ([first.homeSlug, first.awaySlug].find((slug) => has(final, slug)) ?? null) : null;
  };
  const expected = (a: number, b: number): [string | null, string | null] => [positions[a - 1] ?? null, positions[b - 1] ?? null];
  const semis: [BracketTie, BracketTie] = [
    tie("semi1", "Semi-final 1", top ?? [], expected(1, 4), [ordinal(1), ordinal(4)], inFinal(top)),
    tie("semi2", "Semi-final 2", bottom ?? [], expected(2, 3), [ordinal(2), ordinal(3)], inFinal(bottom)),
  ];
  return {
    semis,
    final: tie("final", "Final", finalLegs, [semis[0].winner, semis[1].winner], ["Winner of semi-final 1", "Winner of semi-final 2"]),
    third: tie("third", "3rd place", thirdLegs, [semis[0].loser, semis[1].loser], ["Loser of semi-final 1", "Loser of semi-final 2"]),
  };
}
