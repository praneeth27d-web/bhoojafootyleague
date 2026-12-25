import type { Match } from "./league";

type Fixture = Pick<Match, "id" | "season" | "round" | "matchday" | "date">;

/** A match's place among the others of its matchday, or of its playoff round, in kick-off order. */
export function matchdayPlace<M extends Fixture>(match: M, all: M[]): { previous: M | null; next: M | null; place: number; total: number } {
  const same = all
    .filter((m) => m.season === match.season && (match.round ? m.round === match.round : !m.round && m.matchday === match.matchday))
    .sort((a, b) => Date.parse(a.date) - Date.parse(b.date) || a.id.localeCompare(b.id));
  const index = same.findIndex((m) => m.id === match.id);
  return { previous: same[index - 1] ?? null, next: index < 0 ? null : same[index + 1] ?? null, place: index + 1, total: same.length };
}

/** Which way a finger moved, or null when it was a tap, a scroll, a slow drag or the phone's own swipe from the edge. */
export function swipeDirection(from: { x: number; y: number; time: number }, to: { x: number; y: number; time: number }, screenWidth: number): "previous" | "next" | null {
  const [dx, dy] = [to.x - from.x, to.y - from.y];
  const fromEdge = from.x < 24 || from.x > screenWidth - 24;
  if (fromEdge || Math.abs(dx) < 70 || Math.abs(dx) < Math.abs(dy) * 2 || to.time - from.time > 700) return null;
  return dx < 0 ? "next" : "previous";
}
