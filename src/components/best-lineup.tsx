import { useMemo } from "react";
import { Link } from "@tanstack/react-router";
import { Card } from "@/components/app-shell";
import { LineupPitch, PlayerStatLine } from "@/components/lineup-pitch";
import { bestLineup } from "@/lib/best-lineup";
import { useLeague } from "@/lib/league-data";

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
          <LineupPitch goalkeeper={lineup.goalkeeper} rows={lineup.rows} stats={(player) => player} />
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
                      <PlayerStatLine stats={p} />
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
