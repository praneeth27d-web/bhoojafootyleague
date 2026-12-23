import type { Match } from "./league";

export type ShootoutKick = { number: number; side: "home" | "away"; scored: boolean; home: number; away: number };

/** Every shootout kick in order with the shootout score after it. */
export function shootoutKicks(kicks: Match["shootout"]): ShootoutKick[] {
  let home = 0;
  let away = 0;
  return (kicks ?? []).map((kick, index) => {
    if (kick.scored) { if (kick.side === "home") home++; else away++; }
    return { number: index + 1, side: kick.side, scored: kick.scored, home, away };
  });
}
