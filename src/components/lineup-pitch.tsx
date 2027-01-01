import { Link } from "@tanstack/react-router";
import { SaveIcon } from "@/components/save-icon";
import { Button } from "@/components/ui/button";
import { TeamCrest } from "@/components/team-badge";
import assistBootLight from "@/assets/assist-boot-light.png";
import assistBootDark from "@/assets/assist-boot-dark.png";
import type { Player } from "@/lib/league";

type Stats = { goals: number; assists: number; saves?: number | null };

export function PlayerStatLine({ stats }: { stats: Stats }) {
  const label = `${stats.goals} goals, ${stats.assists} assists${stats.saves == null ? "" : `, ${stats.saves} saves`}`;
  return (
    <span aria-label={label} title={label} className="num flex items-center justify-center gap-2 text-[11px] font-bold">
      <span className="inline-flex items-center gap-0.5"><span aria-hidden="true">⚽</span>{stats.goals}</span>
      <span className="inline-flex items-center gap-0.5">
        <img src={assistBootLight} alt="" className="size-3.5 object-contain dark:hidden" />
        <img src={assistBootDark} alt="" className="hidden size-3.5 object-contain dark:block" />
        {stats.assists}
      </span>
      {stats.saves != null && <span className="inline-flex items-center gap-0.5"><SaveIcon className="size-4" />{stats.saves}</span>}
    </span>
  );
}

function PitchPlayer({ player, stats, showClub }: { player: Player | null; stats: (player: Player) => Stats; showClub: boolean }) {
  if (!player) {
    return (
      <div className="flex min-w-0 max-w-28 flex-1 flex-col items-center px-1 py-2 text-center text-muted-foreground">
        <span className="flex size-11 items-center justify-center rounded-full border-2 border-dashed border-border text-sm">–</span>
        <span className="mt-2 text-xs">No player</span>
      </div>
    );
  }
  return (
    <Button asChild variant="ghost" className="h-auto min-w-0 max-w-28 flex-1 flex-col gap-0 whitespace-normal px-1 py-2 text-center text-foreground">
      <Link to="/players/$playerSlug" params={{ playerSlug: player.slug }} aria-label={`View stats for ${player.name}`}>
        <span className="relative">
          <span className="num flex size-11 items-center justify-center rounded-full border-2 border-primary bg-surface text-sm font-black shadow-sm">{player.jerseyNumber ?? "–"}</span>
          {showClub && player.inSquad && <span className="absolute -bottom-1.5 -right-2.5 flex size-6 items-center justify-center rounded-full border border-border bg-surface"><TeamCrest slug={player.teamSlug} className="mx-0 mt-0 size-4 px-0 pt-0" /></span>}
        </span>
        <span className="mt-2 flex w-full min-w-0 items-center justify-center gap-1 text-xs font-semibold">
          {!showClub && (player.captain || player.viceCaptain) && <span className="num flex h-3.5 shrink-0 items-center justify-center rounded-full bg-foreground px-1 text-[8px] font-black text-background">{player.captain ? "C" : "VC"}</span>}
          <span className="truncate">{player.name}</span>
        </span>
        <span className="mt-1"><PlayerStatLine stats={stats(player)} /></span>
      </Link>
    </Button>
  );
}

/** Five players on a pitch, attack at the top and goalkeeper at the bottom. `rows` run from defence to attack. */
export function LineupPitch({ goalkeeper, rows, stats, showClub = false }: { goalkeeper: Player | null; rows: (Player | null)[][]; stats: (player: Player) => Stats; showClub?: boolean }) {
  return (
    <div className="relative overflow-hidden rounded-md border border-primary/40 bg-surface-muted px-3 py-3">
      <span aria-hidden="true" className="pointer-events-none absolute bottom-0 left-1/2 h-16 w-32 -translate-x-1/2 rounded-t-md border-x-2 border-t-2 border-primary/25" />
      {[...rows].reverse().map((row, index) => (
        <div key={index} className="relative flex min-h-28 items-center justify-evenly gap-1">
          {row.map((player, place) => <PitchPlayer key={player?.id ?? `empty-${place}`} player={player} stats={stats} showClub={showClub} />)}
        </div>
      ))}
      <div className="relative flex min-h-28 items-center justify-center"><PitchPlayer player={goalkeeper} stats={stats} showClub={showClub} /></div>
    </div>
  );
}
