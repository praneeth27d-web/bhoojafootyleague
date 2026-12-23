import { Card } from "@/components/app-shell";
import assistBootLight from "@/assets/assist-boot-light.png";
import assistBootDark from "@/assets/assist-boot-dark.png";
import { playerLine } from "@/lib/best-lineup";
import type { Player } from "@/lib/league";
import { useLeagueRaw } from "@/lib/league-data";
import { playerCareer } from "@/lib/player-career";

const columns = "grid grid-cols-[minmax(0,1fr)_2.5rem_2.5rem_3.25rem] items-center gap-2 px-4";

/** Season-by-season goals and assists. The last column is total G/A, or saves for goalkeepers. */
export function PlayerCareer({ player }: { player: Player }) {
  const raw = useLeagueRaw();
  const career = playerCareer(player.id, raw);
  const keeper = playerLine(player.position) === "GK";
  const last = keeper ? "Saves" : "G/A";
  return (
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
        </div>
        {career.map((s) => (
          <div key={s.season} role="row" className={`${columns} border-b border-border py-4 last:border-0`}>
            <span role="cell" className="text-sm font-semibold">Season {s.season}</span>
            <span role="cell" className="num text-center text-sm font-semibold">{s.goals}</span>
            <span role="cell" className="num text-center text-sm font-semibold">{s.assists}</span>
            <span role="cell" className="flex justify-center"><span className="num min-w-11 rounded-md bg-pos-top px-2 py-1 text-center text-sm font-bold text-event-ink">{keeper ? (s.saves ?? "–") : s.total}</span></span>
          </div>
        ))}
      </div>
      {career.length === 0 && <p className="px-4 py-8 text-center text-sm text-muted-foreground">No seasons recorded yet.</p>}
    </Card>
  );
}
