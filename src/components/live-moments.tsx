import { useEffect, useRef, useState } from "react";
import { liveSnapshot, newMoments, type LiveSnapshot, type Moment } from "@/lib/live-moments";
import { teamName, type Match } from "@/lib/league";
import { cn } from "@/lib/utils";

const SHOW_MS = 3500;

const looks: Record<Moment["kind"], { title: string; box: string; flash: string }> = {
  goal: { title: "GOAL!", box: "bg-[#11E376] text-black", flash: "bg-[#11E376]/25" },
  yellow: { title: "YELLOW CARD", box: "bg-surface text-foreground border border-border", flash: "bg-pos-mid/25" },
  red: { title: "RED CARD", box: "bg-surface text-foreground border border-border", flash: "bg-destructive/25" },
  second_yellow_red: { title: "SECOND YELLOW", box: "bg-surface text-foreground border border-border", flash: "bg-destructive/25" },
  earned: { title: "PENALTY!", box: "bg-primary text-primary-foreground", flash: "bg-primary/25" },
  missed: { title: "PENALTY MISSED", box: "bg-destructive text-white", flash: "bg-destructive/25" },
  shootout_miss: { title: "MISS", box: "bg-destructive text-white", flash: "bg-destructive/25" },
};

function CardShape({ kind }: { kind: Moment["kind"] }) {
  if (kind !== "yellow" && kind !== "red" && kind !== "second_yellow_red") return null;
  return (
    <span aria-hidden="true" className="mx-auto mb-4 flex h-24 w-20 items-center justify-center">
      {kind === "second_yellow_red" && <span className="-mr-8 block h-20 w-14 -rotate-12 rounded-md bg-pos-mid shadow-lg" />}
      <span className={cn("block h-24 w-16 animate-[card-flip_0.8s_ease-out] rounded-md shadow-lg", kind === "yellow" ? "bg-pos-mid" : "bg-pos-low")} />
    </span>
  );
}

/** Pop-ups for goals, cards, penalties and shootout misses while someone is watching live, one after the other. */
export function LiveMoments({ match }: { match: Match }) {
  const last = useRef<LiveSnapshot | null>(null);
  const nextId = useRef(0);
  const [queue, setQueue] = useState<(Moment & { id: number })[]>([]);
  const current = queue[0];

  useEffect(() => {
    const now = liveSnapshot(match);
    const before = last.current;
    last.current = now;
    if (!before) return;
    const added = newMoments(before, now).map((moment) => ({ ...moment, id: nextId.current++ }));
    if (added.length > 0) setQueue((waiting) => [...waiting, ...added]);
  }, [match]);

  useEffect(() => {
    if (!current) return;
    const timer = setTimeout(() => setQueue((waiting) => waiting.slice(1)), SHOW_MS);
    return () => clearTimeout(timer);
  }, [current?.id]);

  if (!current) return null;
  const look = looks[current.kind];
  const club = teamName(current.side === "home" ? match.homeSlug : match.awaySlug);
  return (
    <div key={current.id} role="status" aria-live="assertive" className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center px-6">
      <div className={cn("absolute inset-0 animate-[goal-flash_3.5s_ease-out_forwards]", look.flash)} />
      <div className={cn("relative animate-[goal-pop_3.5s_ease-out_forwards] rounded-2xl px-10 py-6 text-center shadow-2xl", look.box)}>
        <CardShape kind={current.kind} />
        <p className={cn("font-black tracking-widest", current.kind === "shootout_miss" ? "text-7xl" : current.kind === "goal" ? "text-5xl" : "text-3xl")}>{look.title}</p>
        <p className="mt-1 text-lg font-semibold">{current.playerName ? `${current.playerName} · ${club}` : club}</p>
      </div>
    </div>
  );
}
