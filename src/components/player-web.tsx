import { useMemo, useState } from "react";
import { Card } from "@/components/app-shell";
import { WebRatingGuide } from "@/components/web-rating-guide";
import { useLeague } from "@/lib/league-data";
import { playerWebs, WEB_GAMES, type Corner, type PlayerWeb as Web } from "@/lib/player-web";
import { cn } from "@/lib/utils";

const CX = 160;
const CY = 108;
const R = 68;
const RINGS = [25, 50, 75, 100];

type Named = { name: string; corners: Corner[] };

/** `against` draws more players with the same corners behind the main one. The numbers are always the main player's. */
export function WebChart({ corners, name, against = [] }: { corners: Corner[]; name?: string; against?: Named[] }) {
  const [picked, setPicked] = useState<string | null>(null);
  const count = corners.length;
  const at = (index: number, score: number): [number, number] => {
    const angle = -Math.PI / 2 + (index * 2 * Math.PI) / count;
    return [CX + (R * score * Math.cos(angle)) / 100, CY + (R * score * Math.sin(angle)) / 100];
  };
  const points = (list: [number, number][]) => list.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const shape = (list: Corner[]) => points(list.flatMap((c, i) => (c.score === null ? [] : [at(i, c.score)])));
  const chosen = corners.find((c) => c.key === picked);

  return (
    <div>
      <svg viewBox="0 0 320 218" role="group" aria-label="Player web" className="mx-auto block w-full max-w-sm">
        {RINGS.map((ring) => <polygon key={ring} points={points(corners.map((_, i) => at(i, ring)))} className="fill-none stroke-border" strokeWidth="1" />)}
        {corners.map((c, i) => { const [x, y] = at(i, 100); return <line key={c.key} x1={CX} y1={CY} x2={x} y2={y} className="stroke-border" strokeWidth="1" strokeDasharray={c.score === null ? "3 3" : undefined} />; })}
        {against.length > 1 && against.map((other) => <polygon key={other.name} points={shape(other.corners)} className="fill-none stroke-muted-foreground/70" strokeWidth="1.5" strokeLinejoin="round" />)}
        <polygon points={shape(corners)} className="fill-primary/20 stroke-primary" strokeWidth="2" strokeLinejoin="round" />
        {against.length === 1 && <polygon points={shape(against[0]!.corners)} className="fill-foreground/5 stroke-foreground" strokeWidth="2" strokeDasharray="5 3" strokeLinejoin="round" />}
        {corners.map((c, i) => {
          const [x, y] = at(i, 100);
          const middle = i === 0 || i === count / 2;
          const right = i < count / 2;
          // Long labels take two lines, broken at the last space.
          const gap = c.label.lastIndexOf(" ");
          const words = middle || c.label.length <= 10 || gap < 0 ? [c.label] : [c.label.slice(0, gap), c.label.slice(gap + 1)];
          const tx = middle ? x : x + (right ? 9 : -9);
          const top = i === 0 ? y - 22 : middle ? y + 16 : y - 2 - (words.length - 1) * 6;
          const active = c.key === picked;
          const pick = () => setPicked(active ? null : c.key);
          return (
            <g key={c.key} role="button" tabIndex={0} aria-pressed={active} aria-label={`${c.label}: ${c.score ?? c.missing}`} onClick={pick}
              onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(); } }} className="group cursor-pointer outline-none">
              <rect x={middle ? tx - 55 : right ? tx - 14 : tx - 78} y={top - 14} width={middle ? 110 : 92} height={24 + words.length * 14} rx="6" className={cn("fill-transparent group-focus-visible:stroke-ring", active && "fill-primary/10")} />
              <text textAnchor={middle ? "middle" : right ? "start" : "end"} className="fill-muted-foreground text-[12px]">
                {words.map((word, line) => <tspan key={word} x={tx} y={top + line * 13}>{word}</tspan>)}
              </text>
              <text x={tx} y={top + words.length * 13 + 2} textAnchor={middle ? "middle" : right ? "start" : "end"} className={cn(c.score === null ? "fill-muted-foreground text-[11px]" : "num fill-foreground text-[14px] font-bold")}>{c.score ?? c.missing}</text>
              {c.score !== null && <circle cx={at(i, c.score)[0]} cy={at(i, c.score)[1]} r={active ? 5.5 : 4} className="fill-primary" />}
            </g>
          );
        })}
      </svg>
      <div className="min-h-5 text-center text-xs text-muted-foreground" aria-live="polite">
        {!chosen ? `Tap a corner to see the real ${against.length ? "stats" : "stat"}`
          : against.length === 0 ? <><strong className="text-foreground">{chosen.label}:</strong> {chosen.detail}</>
          : <>
            <p className="font-bold text-foreground">{chosen.label}</p>
            {[{ name: name ?? "", corners }, ...against].map((p) => <p key={p.name}><strong className="text-foreground">{p.name}:</strong> {p.corners.find((c) => c.key === picked)?.detail}</p>)}
          </>}
      </div>
    </div>
  );
}

const ROLE = { keeper: "In goal", outfield: "Outfield" } as const;

function WebBlock({ web, named }: { web: Web; named: boolean }) {
  const games = `${web.games} ${web.games === 1 ? "game" : "games"}`;
  return (
    <section aria-label={ROLE[web.role]} className="min-w-0 px-4 py-4">
      <div className="mb-3 flex items-end justify-between gap-3">
        <div>{named && <h3 className="text-sm font-bold">{ROLE[web.role]}</h3>}<p className="text-xs text-muted-foreground">{games}</p></div>
        {web.rating !== null && <div className="text-right"><span className="num block text-2xl font-black leading-none text-primary">{web.rating}</span><span className="text-xs text-muted-foreground">Web rating</span></div>}
      </div>
      {web.corners ? <WebChart corners={web.corners} /> : <p className="py-6 text-center text-sm text-muted-foreground">Needs {WEB_GAMES} games{named || web.role === "keeper" ? (web.role === "keeper" ? " in goal" : " outfield") : ""}.</p>}
    </section>
  );
}

/** The player's web for the season being viewed, and a second one for players who both keep goal and play outfield. */
export function PlayerWeb({ playerId }: { playerId: string }) {
  const { players, matches, knockouts } = useLeague();
  const webs = useMemo(() => playerWebs(playerId, players, [...matches, ...knockouts]), [playerId, players, matches, knockouts]);
  if (webs.length === 0) return null;
  return (
    <Card title="Player web">
      <div className={cn("divide-y divide-border", webs.length > 1 && "sm:grid sm:grid-cols-2 sm:divide-x sm:divide-y-0")}>
        {webs.map((web) => <WebBlock key={web.role} web={web} named={webs.length > 1} />)}
      </div>
      <WebRatingGuide roles={webs.map((web) => web.role)} />
    </Card>
  );
}
