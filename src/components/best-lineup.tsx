import { useMemo } from "react";
import { Link } from "@tanstack/react-router";
import { Card } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import assistBootLight from "@/assets/assist-boot-light.png";
import assistBootDark from "@/assets/assist-boot-dark.png";
import { bestLineup } from "@/lib/best-lineup";
import type { Player } from "@/lib/league";
import { useLeague } from "@/lib/league-data";

function SeasonStats({ player }: { player: Player }) {
  const label = `${player.goals} goals, ${player.assists} assists${player.saves == null ? "" : `, ${player.saves} saves`}`;
  return (
    <span aria-label={label} title={label} className="num flex items-center justify-center gap-2 text-[11px] font-bold">
      <span className="inline-flex items-center gap-0.5"><span aria-hidden="true">⚽</span>{player.goals}</span>
      <span className="inline-flex items-center gap-0.5">
        <img src={assistBootLight} alt="" className="size-3.5 object-contain dark:hidden" />
        <img src={assistBootDark} alt="" className="hidden size-3.5 object-contain dark:block" />
        {player.assists}
      </span>
      {player.saves != null && <span className="inline-flex items-center gap-0.5"><span aria-hidden="true">🧤</span>{player.saves}</span>}
    </span>
  );
}

function PitchPlayer({ player }: { player: Player | null }) {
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
        <span className="num flex size-11 items-center justify-center rounded-full border-2 border-primary bg-surface text-sm font-black shadow-sm">{player.jerseyNumber ?? "–"}</span>
        <span className="mt-2 flex w-full min-w-0 items-center justify-center gap-1 text-xs font-semibold">
          {(player.captain || player.viceCaptain) && <span className="num flex h-3.5 shrink-0 items-center justify-center rounded-full bg-foreground px-1 text-[8px] font-black text-background">{player.captain ? "C" : "VC"}</span>}
          <span className="truncate">{player.name}</span>
        </span>
        <span className="mt-1"><SeasonStats player={player} /></span>
      </Link>
    </Button>
  );
}

/** A club's best five for the season in its most used formation, with everyone else on the bench. */
export function BestLineup({ teamSlug }: { teamSlug: string }) {
  const { squad, allMatches, season } = useLeague();
  const lineup = useMemo(() => bestLineup(squad(teamSlug), allMatches, teamSlug, season), [squad, allMatches, teamSlug, season]);
  const empty = !lineup.goalkeeper && lineup.rows.every((row) => row.every((p) => !p));

  return (
    <Card title="Best lineup" className="mt-6" action={<span className="num text-xs font-semibold text-muted-foreground">{lineup.formation}</span>}>
      {empty ? (
        <p className="px-4 py-10 text-center text-sm text-muted-foreground">No players in this squad yet.</p>
      ) : (
        <div className="space-y-5 px-4 py-4">
          {!lineup.usesStats && <p className="text-xs text-muted-foreground">No Season {season} matches played yet, so this lineup is based on positions and market values.</p>}
          <div className="relative overflow-hidden rounded-md border border-primary/40 bg-surface-muted px-3 py-3">
            <span aria-hidden="true" className="pointer-events-none absolute bottom-0 left-1/2 h-16 w-32 -translate-x-1/2 rounded-t-md border-x-2 border-t-2 border-primary/25" />
            {[...lineup.rows].reverse().map((row, index) => (
              <div key={index} className="relative flex min-h-28 items-center justify-evenly gap-1">
                {row.map((player, place) => <PitchPlayer key={player?.id ?? `empty-${place}`} player={player} />)}
              </div>
            ))}
            <div className="relative flex min-h-28 items-center justify-center"><PitchPlayer player={lineup.goalkeeper} /></div>
          </div>
          <section>
            <h3 className="mb-1 text-xs font-bold uppercase text-muted-foreground">Bench</h3>
            {lineup.bench.length === 0 ? (
              <p className="py-2 text-sm text-muted-foreground">No players on the bench.</p>
            ) : (
              <ul className="divide-y divide-border">
                {lineup.bench.map((p) => (
                  <li key={p.id}>
                    <Link to="/players/$playerSlug" params={{ playerSlug: p.slug }} className="flex items-center gap-3 py-2.5 text-sm transition-colors hover:text-primary">
                      <span className="num flex size-7 shrink-0 items-center justify-center rounded-full border border-border bg-surface-muted text-xs font-bold">{p.jerseyNumber ?? "–"}</span>
                      <span className="min-w-0 flex-1 truncate font-semibold">{p.name}{p.position && <span className="ml-2 text-xs font-normal text-muted-foreground">{p.position}</span>}</span>
                      <SeasonStats player={p} />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </Card>
  );
}
