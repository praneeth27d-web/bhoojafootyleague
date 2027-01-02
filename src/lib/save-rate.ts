import { keeperAt } from "./penalty-saves";

/** Saves are recorded from this season on. */
export const SAVES_FROM_SEASON = 3;

export type KeeperMatch = {
  season: number;
  /** Everyone in the match with their saves, or null where none were entered. */
  lineup: { playerId: string; side: "home" | "away"; starter: boolean; place: number; saves: number | null; /** Goals let in, as entered in League Admin. */ conceded?: number | null }[];
  swaps: { side: "home" | "away"; outId: string; inId: string; at: string | null }[];
  /** Final score. */
  score: { home: number; away: number };
  /** Recorded goals, with the side that let each one in. */
  goals: { against: "home" | "away"; at: string | null }[];
};

/** What a player did in goal in one match, or null if they never kept or nobody's saves were recorded. */
export function keeperGame(playerId: string, match: KeeperMatch): { saves: number; conceded: number } | null {
  if (match.season < SAVES_FROM_SEASON || !match.lineup.some((l) => l.saves !== null)) return null;
  const conceded = concededInGoal(playerId, match);
  return conceded === null ? null : { saves: match.lineup.find((l) => l.playerId === playerId)?.saves ?? 0, conceded };
}

/**
 * Goals a player let in while in goal, or null if they never kept goal in the match. Works for every season.
 * A number entered in League Admin always wins; a keeper left on automatic then answers for the club's other goals.
 */
export function concededInGoal(playerId: string, match: KeeperMatch): number | null {
  const own = match.lineup.find((l) => l.playerId === playerId);
  if (!own) return null;
  if (own.conceded != null) return own.conceded;
  const starter = match.lineup.find((l) => l.side === own.side && l.starter && l.place === 0)?.playerId ?? null;
  const swaps = match.swaps.filter((s) => s.side === own.side);
  // Everyone who was in goal because they started there or came on for the keeper.
  const keepers = new Set([starter, ...swaps.map((s) => keeperAt(starter, swaps, s.at))]);
  if (!keepers.has(playerId) && !own.saves) return null;
  const against = match.score[own.side === "home" ? "away" : "home"];
  if (concededEntered(own.side, match)) return Math.max(0, against - match.lineup.reduce((sum, l) => sum + (l.side === own.side ? l.conceded ?? 0 : 0), 0));
  // Goals let in while a different keeper was on the pitch are not theirs.
  const others = keepers.has(playerId) ? match.goals.filter((g) => g.against === own.side && keeperAt(starter, swaps, g.at) !== playerId).length : 0;
  return Math.max(0, against - others);
}

/** Whether the league admin has split a side's goals conceded between its goalkeepers. */
export const concededEntered = (side: "home" | "away", match: Pick<KeeperMatch, "lineup">) => match.lineup.some((l) => l.side === side && l.conceded != null);

/** Saves ÷ (saves + goals conceded) × 100, or null when no shot on target was faced. */
export const savePercentage = (saves: number, conceded: number) => (saves + conceded > 0 ? (saves / (saves + conceded)) * 100 : null);
