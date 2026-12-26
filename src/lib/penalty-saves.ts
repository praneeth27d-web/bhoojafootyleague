/** Who saved a penalty and who gave one away are recorded from this season on. */
export const PENALTY_DETAILS_FROM_SEASON = 3;

type Swap = { outId: string; inId: string; at: string | null };

/** The keeper on the pitch when a penalty was taken: the starter in goal, or whoever has replaced them since. */
export function keeperAt(starter: string | null, swaps: Swap[], at: string | null): string | null {
  if (!starter || !at) return starter;
  return [...swaps]
    .filter((s) => s.at !== null && Date.parse(s.at) <= Date.parse(at))
    .sort((a, b) => Date.parse(a.at!) - Date.parse(b.at!))
    .reduce((keeper, s) => (s.outId === keeper ? s.inId : keeper), starter);
}

export type PenaltyMatch = {
  /** The player in goal at kick-off, per side. */
  keepers: { home: string | null; away: string | null };
  swaps: { side: "home" | "away"; outId: string; inId: string; at: string | null }[];
  /** Penalties scored, with the scorer's side. */
  scored: { side: "home" | "away"; at: string | null }[];
  /** Player ids credited with a save. */
  savedBy: string[];
};

/** Penalties a player saved, and how many they let in. One that missed the goal counts as neither. */
export function penaltyRecord(playerId: string, match: PenaltyMatch): { saved: number; letIn: number } {
  const letIn = match.scored.filter((goal) => {
    const side = goal.side === "home" ? "away" : "home";
    return keeperAt(match.keepers[side], match.swaps.filter((s) => s.side === side), goal.at) === playerId;
  }).length;
  return { saved: match.savedBy.filter((id) => id === playerId).length, letIn };
}
