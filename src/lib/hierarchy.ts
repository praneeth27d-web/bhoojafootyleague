import { marketValueAmount } from "./market-value";
import type { Player } from "./league";

const UNPLACED = Number.MAX_SAFE_INTEGER;

type Ranked = Pick<Player, "name" | "captain" | "viceCaptain" | "marketValue"> & { squadOrder?: number | null };

/**
 * A club's players in the order the league admin set. Players without a saved place come after them:
 * captain, vice captain, then highest market value.
 */
export function hierarchyOrder<P extends Ranked>(players: P[]): P[] {
  return [...players].sort(
    (a, b) =>
      (a.squadOrder ?? UNPLACED) - (b.squadOrder ?? UNPLACED) ||
      Number(b.captain) - Number(a.captain) ||
      Number(b.viceCaptain) - Number(a.viceCaptain) ||
      marketValueAmount(b.marketValue) - marketValueAmount(a.marketValue) ||
      a.name.localeCompare(b.name),
  );
}

/** Moves one item up (-1) or down (+1), leaving the list as it is at either end. */
export function moveItem<T>(list: T[], index: number, step: -1 | 1): T[] {
  const target = index + step;
  if (index < 0 || index >= list.length || target < 0 || target >= list.length) return list;
  const next = [...list];
  const [item] = next.splice(index, 1);
  if (item !== undefined) next.splice(target, 0, item);
  return next;
}
