import { useState } from "react";
import { Card } from "@/components/app-shell";
import type { Contender, RaceStage } from "@/lib/award-race";
import { cn } from "@/lib/utils";

/** The contenders' running totals after each matchday. The picked player is green, the rest stay grey behind. */
export function RaceGraph({ contenders, stages, unit }: { contenders: Contender[]; stages: RaceStage[]; unit: (value: number) => string }) {
  const [picked, setPicked] = useState<string | null>(null);
  const [point, setPoint] = useState<number | null>(null);
  const last = stages.length;
  if (last < 2 || contenders.length === 0) return null;

  const at = Math.min(point ?? last, last);
  const selected = contenders.find((c) => c.player.id === picked) ?? contenders[0]!;
  const most = Math.max(...contenders.map((c) => c.value));
  const step = [1, 2, 5, 10, 20, 50].find((s) => most / s <= 5) ?? 100;
  const high = Math.ceil(most / step) * step;
  const ticks = Array.from({ length: high / step + 1 }, (_, i) => i * step);
  const x = (index: number) => (index / last) * 100;
  const y = (value: number) => 100 - (value / high) * 100;
  const drawn = [...contenders.filter((c) => c !== selected), selected];
  const stageName = (index: number) => (index === 0 ? "Season start" : stages[index - 1]!.label);

  return (
    <Card title="The race so far">
      <div className="space-y-4 px-4 py-4">
        <div role="group" aria-label="Choose a player" className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {contenders.map((c) => (
            <button key={c.player.id} type="button" aria-pressed={c === selected} onClick={() => setPicked(c.player.id)}
              className={cn("flex min-h-11 items-center justify-between gap-2 rounded-md border px-3 text-sm transition-colors", c === selected ? "border-primary bg-primary/10" : "border-border hover:bg-accent")}>
              <span className="truncate font-semibold">{c.player.name}</span>
              <span className="num font-bold">{c.history[at]}</span>
            </button>
          ))}
        </div>
        <p className="text-sm" aria-live="polite">
          <strong>{selected.player.name}</strong><span className="text-muted-foreground">, {stageName(at)}: </span><span className="num font-bold text-primary">{unit(selected.history[at]!)}</span>
        </p>
        <div className="flex">
          <div aria-hidden="true" className="num relative mr-2 h-52 w-6 shrink-0 text-right text-[11px] text-muted-foreground">
            {ticks.map((tick) => <span key={tick} className="absolute right-0 -translate-y-1/2" style={{ top: `${y(tick)}%` }}>{tick}</span>)}
          </div>
          <div className="relative mr-1.5 h-52 min-w-0 flex-1">
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" className="absolute inset-0 size-full overflow-visible">
              {ticks.map((tick) => <line key={tick} x1="0" x2="100" y1={y(tick)} y2={y(tick)} vectorEffect="non-scaling-stroke" className="stroke-border" strokeWidth="1" />)}
              <line x1={x(at)} x2={x(at)} y1="0" y2="100" vectorEffect="non-scaling-stroke" className="stroke-muted-foreground" strokeWidth="1" />
              {drawn.map((c) => (
                <polyline key={c.player.id} points={c.history.map((value, i) => `${x(i)},${y(value)}`).join(" ")} fill="none" vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round"
                  className={c === selected ? "stroke-primary" : "stroke-muted-foreground/45"} strokeWidth={c === selected ? 3 : 1.5} />
              ))}
            </svg>
            <span aria-hidden="true" className="absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-surface bg-primary" style={{ left: `${x(at)}%`, top: `${y(selected.history[at]!)}%` }} />
            <input type="range" min={0} max={last} step={1} value={at} onChange={(e) => setPoint(Number(e.target.value))} aria-label="Move through the season" aria-valuetext={`${stageName(at)}: ${selected.player.name} ${unit(selected.history[at]!)}`}
              className="peer absolute inset-0 m-0 size-full cursor-pointer touch-pan-y opacity-0" />
            <span aria-hidden="true" className="pointer-events-none absolute -inset-1 rounded-md peer-focus-visible:ring-2 peer-focus-visible:ring-ring" />
          </div>
        </div>
        <div className="flex justify-between gap-3 pl-8 text-[11px] text-muted-foreground"><span>Season start</span><span>{stageName(last)}</span></div>
      </div>
    </Card>
  );
}
