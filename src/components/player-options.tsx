import type { ReactNode } from "react";
import { teamName, type Team } from "@/lib/league";
import { playersByClub, type PickablePlayer } from "@/lib/players-by-club";

/** The options of every player picker: players listed under their club. Goes inside a <select>; `clubs` comes from useClubs. */
export function PlayerOptions<T extends PickablePlayer>({ players, clubs, keepOrder, groupLabel = (name) => name, label = (p) => p.name, optionValue = (p) => p.id, disabled }: {
  players: T[];
  clubs: Pick<Team, "slug" | "name">[];
  /** Keep the given order inside each club instead of A to Z. */
  keepOrder?: boolean;
  groupLabel?: (clubName: string) => string;
  label?: (player: T) => ReactNode;
  optionValue?: (player: T) => string;
  disabled?: (player: T) => boolean;
}) {
  return <>{playersByClub(players, clubs, teamName, keepOrder).map((group) => (
    <optgroup key={group.key} label={groupLabel(group.name)}>
      {group.players.map((p) => <option key={p.id} value={optionValue(p)} disabled={disabled?.(p)}>{label(p)}</option>)}
    </optgroup>
  ))}</>;
}
