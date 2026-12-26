import { Card } from "@/components/app-shell";
import assistBootLight from "@/assets/assist-boot-light.png";
import assistBootDark from "@/assets/assist-boot-dark.png";
import { TransferHistory } from "@/components/transfer-history";
import { playerLine } from "@/lib/best-lineup";
import type { Player } from "@/lib/league";
import { useLeagueRaw } from "@/lib/league-data";
import { formatCr } from "@/lib/market-value";
import { axisTicks, careerValues, playerCareer, type CareerValue } from "@/lib/player-career";
import { usePlayerRatings } from "@/lib/use-player-ratings";
import { cn } from "@/lib/utils";

const columns = "grid grid-cols-[minmax(0,1fr)_1.75rem_1.75rem_2.75rem_2.5rem_2.5rem] items-center gap-1.5 sm:gap-3 px-4";

/**
 * One bar per season, all measured from zero so their heights can be compared fairly. The bars share the full width,
 * so they are wide for a few seasons and get narrower as more are added; the chart only scrolls after about eight.
 */
function ValueChart({ values, name }: { values: CareerValue[]; name: string }) {
  const ticks = axisTicks(Math.max(...values.map((v) => v.amount)));
  const top = ticks.at(-1) || 1;
  const many = values.length > 4;
  const gap = many ? "gap-2 px-2" : "gap-5 px-4";
  return (
    <Card title="Market value">
      <div className="flex px-4 pb-4 pt-9">
        <div aria-hidden="true" className="num relative mr-2 h-52 w-11 shrink-0 text-[11px] text-muted-foreground">
          {ticks.map((tick) => <span key={tick} className="absolute right-0 translate-y-1/2" style={{ bottom: `${(tick / top) * 100}%` }}>{tick === 0 ? "₹0" : formatCr(tick)}</span>)}
        </div>
        <div className="-mt-6 min-w-0 flex-1 overflow-x-auto pt-6">
          <div className="relative min-w-fit">
            <div aria-hidden="true" className="absolute inset-x-0 top-0 h-52 border-l border-muted-foreground/60">
              {ticks.map((tick) => <span key={tick} className={cn("absolute inset-x-0 border-t", tick === 0 ? "border-muted-foreground/60" : "border-dashed border-border")} style={{ bottom: `${(tick / top) * 100}%` }} />)}
            </div>
            <ol aria-label={`${name}'s market value by season`} className={cn("relative flex justify-center", gap)}>
              {values.map((v, index) => {
                const previous = values[index - 1];
                const change = previous ? v.amount - previous.amount : 0;
                const newest = index === values.length - 1;
                return (
                  <li key={v.season} className="flex min-w-9 max-w-36 flex-1 flex-col items-center">
                    <span className="relative block h-52 w-full">
                      <span className={cn("num absolute inset-x-0 mb-1 text-center font-bold", many ? "text-[11px]" : "text-sm", newest && "text-primary")} style={{ bottom: `${(v.amount / top) * 100}%` }}>{formatCr(v.amount)}</span>
                      <span aria-hidden="true" className={cn("absolute inset-x-0 bottom-0 rounded-t-md", newest ? "bg-primary" : "bg-[color-mix(in_oklab,var(--primary)_45%,var(--surface))]")} style={{ height: `${(v.amount / top) * 100}%` }} />
                    </span>
                    <span className="pt-2 text-center text-xs font-semibold text-foreground">{many ? <abbr title={`Season ${v.season}`} className="no-underline">S{v.season}</abbr> : `Season ${v.season}`}</span>
                    <span className={cn("num mt-1 min-h-4 text-center font-semibold", many ? "text-[10px]" : "text-xs", change > 0 ? "text-primary" : change < 0 ? "text-destructive" : "text-muted-foreground")}>
                      {!previous ? "" : change === 0 ? (many ? "–" : "No change") : `${change > 0 ? "+" : "−"}${formatCr(Math.abs(change))}`}
                    </span>
                  </li>
                );
              })}
            </ol>
          </div>
        </div>
      </div>
    </Card>
  );
}

/** Season-by-season goals, assists, total G/A (saves for goalkeepers), POTMs and web rating. */
export function PlayerCareer({ player }: { player: Player }) {
  const raw = useLeagueRaw();
  const ratingOf = usePlayerRatings();
  const career = playerCareer(player.id, raw);
  const values = careerValues(player.id, raw.players.find((p) => p.id === player.id)?.market_value ?? null, raw.rosters ?? []);
  const keeper = playerLine(player.position) === "GK";
  const last = keeper ? "Saves" : "G/A";
  return (
    <>
    <Card>
      <div role="table" aria-label={`${player.name}'s career by season`}>
        <div role="row" className={`${columns} border-b border-border py-3`}>
          <span role="columnheader" className="text-sm font-bold">Career</span>
          <span role="columnheader" aria-label="Goals" title="Goals" className="text-center">⚽</span>
          <span role="columnheader" aria-label="Assists" title="Assists" className="flex justify-center">
            <img src={assistBootLight} alt="" className="size-5 object-contain dark:hidden" />
            <img src={assistBootDark} alt="" className="hidden size-5 object-contain dark:block" />
          </span>
          <span role="columnheader" title={keeper ? "Saves" : "Total goals and assists"} className="text-center text-xs font-bold text-muted-foreground">{last}</span>
          <span role="columnheader" title="Player of the match awards" className="text-center text-xs font-bold text-muted-foreground">POTM</span>
          <span role="columnheader" className="text-center text-xs font-bold text-muted-foreground">Web rating</span>
        </div>
        {career.map((s) => (
          <div key={s.season} role="row" className={`${columns} border-b border-border py-4 last:border-0`}>
            <span role="cell" className="text-sm font-semibold">Season {s.season}</span>
            <span role="cell" className="num text-center text-sm font-semibold">{s.goals}</span>
            <span role="cell" className="num text-center text-sm font-semibold">{s.assists}</span>
            <span role="cell" className="flex justify-center"><span className="num min-w-11 rounded-md bg-pos-top px-2 py-1 text-center text-sm font-bold text-event-ink">{keeper ? (s.saves ?? "–") : s.total}</span></span>
            <span role="cell" className="num text-center text-sm font-semibold">{s.potm}</span>
            <span role="cell" className="num text-center text-sm font-semibold">{ratingOf(player.id, s.season) ?? "–"}</span>
          </div>
        ))}
      </div>
      {career.length === 0 && <p className="px-4 py-8 text-center text-sm text-muted-foreground">No seasons recorded yet.</p>}
    </Card>
    {values.length > 0 && <ValueChart values={values} name={player.name} />}
    <TransferHistory playerId={player.id} />
    </>
  );
}
