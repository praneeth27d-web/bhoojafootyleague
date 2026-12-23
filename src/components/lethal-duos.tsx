import { ArrowRight } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { TeamCrest } from "@/components/team-badge";
import { lethalDuos } from "@/lib/duos-streaks";
import type { Match, Player } from "@/lib/league";

const SHOWN = 20;

/** Ranking of assist-to-goal partnerships in the given matches. */
export function LethalDuos({ matches, players }: { matches: Match[]; players: Player[] }) {
  const byId = new Map(players.map((p) => [p.id, p]));
  const all = lethalDuos(matches).flatMap((duo) => {
    const from = byId.get(duo.assistId);
    const to = byId.get(duo.scorerId);
    return from && to ? [{ ...duo, from, to }] : [];
  });
  if (all.length === 0) return <p className="px-4 py-10 text-center text-sm text-muted-foreground">No assisted goals yet.</p>;
  const name = (player: Player) => <Link to="/players/$playerSlug" params={{ playerSlug: player.slug }} className="truncate font-semibold hover:text-primary">{player.name}</Link>;
  return (
    <>
      <ol className="divide-y divide-border">
        {all.slice(0, SHOWN).map((duo) => (
          <li key={`${duo.assistId}-${duo.scorerId}`} className="flex items-center gap-3 px-4 py-3 text-sm">
            <span className="num w-5 shrink-0 text-muted-foreground">{all.findIndex((d) => d.goals === duo.goals) + 1}</span>
            {duo.to.inSquad && <TeamCrest slug={duo.to.teamSlug} className="size-6" />}
            <span className="flex min-w-0 flex-1 items-center gap-2">{name(duo.from)}<ArrowRight className="size-3.5 shrink-0 text-primary" aria-label="assists" />{name(duo.to)}</span>
            <span className="num shrink-0 font-bold">{duo.goals} {duo.goals === 1 ? "goal" : "goals"}</span>
          </li>
        ))}
      </ol>
      <p className="border-t border-border px-4 py-3 text-xs text-muted-foreground">The first player assists, the second scores. Matches played as a replacement don't count.</p>
    </>
  );
}
