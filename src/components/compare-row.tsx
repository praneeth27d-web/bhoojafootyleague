import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type Side = "home" | "away";

/** One stat for both clubs. With `values`, a bar grows out from the middle for each club, sized against the larger number. */
export function CompareRow({ label, home, away, better, values }: { label: string; home: ReactNode; away: ReactNode; better?: Side | null; values?: [number | null, number | null] }) {
  const largest = Math.max(0, ...(values ?? []).map((v) => v ?? 0));
  const number = (side: Side) => cn("num min-w-0 text-[15px] font-bold", side === "away" && "text-right", better === side && "text-primary");
  const bar = (side: Side, value: number | null) => (
    <span className={cn("flex h-1.5 overflow-hidden rounded-full bg-border", side === "home" && "justify-end")}>
      <span className={cn("h-full rounded-full", better === side ? "bg-primary" : "bg-muted-foreground")} style={{ width: `${largest > 0 ? ((value ?? 0) / largest) * 100 : 0}%` }} />
    </span>
  );
  return (
    <div role="row" className="px-4 py-3">
      <div role="presentation" className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3">
        <span role="cell" className={number("home")}>{home}</span>
        <span role="rowheader" className="text-center text-[13px] text-muted-foreground">{label}</span>
        <span role="cell" className={number("away")}>{away}</span>
      </div>
      {values && <div aria-hidden="true" className="mt-2 grid grid-cols-2 gap-1">{bar("home", values[0])}{bar("away", values[1])}</div>}
    </div>
  );
}

/** Which side has the better number, or null when they are level or one is missing. */
export function betterSide(home: number | null, away: number | null, lowerWins = false): "home" | "away" | null {
  if (home === null || away === null || home === away) return null;
  return home > away !== lowerWins ? "home" : "away";
}
