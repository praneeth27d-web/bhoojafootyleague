import { formationCounts } from "./best-lineup";

export const FORMATIONS = ["1-2-1", "2-2", "3-1", "1-3", "2-1-1", "1-1-2", "4-0", "0-4", "1-2-1 diamond", "2-2 box"];

const names: Record<"DEF" | "MID" | "FWD", Record<number, string[]>> = {
  DEF: { 1: ["Centre back"], 2: ["Left back", "Right back"], 3: ["Left back", "Centre back", "Right back"], 4: ["Left back", "Left centre back", "Right centre back", "Right back"] },
  MID: { 1: ["Midfielder"], 2: ["Left midfielder", "Right midfielder"], 3: ["Left midfielder", "Centre midfielder", "Right midfielder"], 4: ["Left midfielder", "Left centre midfielder", "Right centre midfielder", "Right midfielder"] },
  FWD: { 1: ["Striker"], 2: ["Left forward", "Right forward"], 3: ["Left wing", "Striker", "Right wing"], 4: ["Left wing", "Left striker", "Right striker", "Right wing"] },
};

/** The five position names for a formation, goalkeeper first, in the order lineups are stored. */
export function positionNames(formation: string): string[] {
  const counts = formationCounts(formation);
  const attackOnly = /^\s*0/.test(formation);
  return [
    "Goalkeeper",
    ...counts.flatMap((n, row) => {
      const line = counts.length === 1 ? (attackOnly ? "FWD" : "DEF") : row === 0 ? "DEF" : row === counts.length - 1 ? "FWD" : "MID";
      return names[line][n] ?? Array.from({ length: n }, (_, i) => `Player ${i + 1}`);
    }),
  ];
}

type Placed = { positionIndex: number };

/**
 * Puts starters into the five places. When every starter has their own place (0–4) and gaps are kept, an empty
 * position stays empty; older lineups with repeated or missing numbers are simply filled in order.
 */
export function placeStarters<T extends Placed>(starters: T[], keepGaps: boolean): (T | null)[] {
  const sorted = [...starters].sort((a, b) => a.positionIndex - b.positionIndex);
  const own = new Set(sorted.map((s) => s.positionIndex));
  const valid = own.size === sorted.length && sorted.every((s) => s.positionIndex <= 4);
  if (keepGaps && valid) return Array.from({ length: 5 }, (_, i) => sorted.find((s) => s.positionIndex === i) ?? null);
  return Array.from({ length: 5 }, (_, i) => sorted[i] ?? null);
}

export type SlotEntry = { id: string; playerId: string; role: "starter" | "substitute"; positionIndex: number; played: boolean; isReplacement: boolean };
export type LineupWrite = { player_id: string; role: "starter" | "substitute"; position_index: number; played: boolean; is_replacement: boolean };

/**
 * Works out what to save when `playerId` is chosen for a place in one team's lineup (null empties it).
 * A player who already has a place swaps with whoever is there; a new player replaces them.
 */
export function planSlotChange(entries: SlotEntry[], slot: number, playerId: string | null, isReplacement: boolean, keepGaps: boolean): { upserts: LineupWrite[]; removeIds: string[] } {
  const starters = entries.filter((e) => e.role === "starter");
  const places = placeStarters(starters, keepGaps);
  const removeIds = starters.filter((s) => !places.includes(s)).map((s) => s.id);
  const before = new Map(entries.map((e) => [e.id, e]));
  const occupant = places[slot] ?? null;
  if ((occupant?.playerId ?? null) === playerId) return { upserts: [], removeIds: [] };

  const upserts: LineupWrite[] = [];
  const write = (e: Omit<SlotEntry, "id">) => upserts.push({ player_id: e.playerId, role: e.role, position_index: e.positionIndex, played: e.played, is_replacement: e.isReplacement });
  const moving = playerId ? entries.find((e) => e.playerId === playerId) : undefined;
  const movingFrom = moving ? places.indexOf(moving) : -1;

  const next: (Omit<SlotEntry, "id"> & { id?: string } | null)[] = [...places];
  next[slot] = playerId ? { ...(moving ?? { playerId, played: true, isReplacement }), role: "starter", positionIndex: slot } : null;
  if (moving && movingFrom >= 0) next[movingFrom] = occupant;
  else if (occupant) {
    // A substitute taking a place sends the starter to the bench; otherwise the old player leaves the lineup.
    if (moving) write({ ...occupant, role: "substitute", positionIndex: moving.positionIndex });
    else removeIds.push(occupant.id);
  }
  next.forEach((entry, index) => {
    if (!entry) return;
    const old = entry.id ? before.get(entry.id) : undefined;
    if (!old || old.role !== "starter" || old.positionIndex !== index) write({ ...entry, role: "starter", positionIndex: index });
  });
  return { upserts, removeIds: removeIds.filter((id) => id !== moving?.id) };
}
