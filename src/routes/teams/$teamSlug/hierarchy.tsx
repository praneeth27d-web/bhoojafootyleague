import { createFileRoute, Link, useParams } from "@tanstack/react-router";
import { Card } from "@/components/app-shell";
import { getTeam } from "@/lib/league";
import { useLeague } from "@/lib/league-data";
import { hierarchyOrder } from "@/lib/hierarchy";
import { SQUAD_RULES_FROM_SEASON } from "@/lib/squad-membership";

export const Route = createFileRoute("/teams/$teamSlug/hierarchy")({
  head: ({ params }) => {
    const name = getTeam(params.teamSlug)?.name ?? "Team";
    const title = `${name} Hierarchy — Bhooja Football League`;
    const description = `The player hierarchy at ${name} in the Bhooja Football League.`;
    return { meta: [{ title }, { name: "description", content: description }, { property: "og:title", content: title }, { property: "og:description", content: description }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] };
  },
  component: TeamHierarchy,
});

function TeamHierarchy() {
  const { teamSlug } = useParams({ from: "/teams/$teamSlug" });
  const { squad, season } = useLeague();
  const players = season >= SQUAD_RULES_FROM_SEASON ? hierarchyOrder(squad(teamSlug)) : [];
  return (
    <Card title="Hierarchy">
      {players.length === 0 ? (
        <p className="px-4 py-10 text-center text-sm text-muted-foreground">
          {season < SQUAD_RULES_FROM_SEASON ? `Hierarchy starts from Season ${SQUAD_RULES_FROM_SEASON}.` : "No players in this squad yet."}
        </p>
      ) : (
        <ol className="divide-y divide-border">
          {players.map((p, index) => (
            <li key={p.id}>
              <Link to="/players/$playerSlug" params={{ playerSlug: p.slug }} className="flex items-center gap-4 px-4 py-3 transition-colors hover:bg-accent active:bg-accent/70">
                <span className="num flex size-8 shrink-0 items-center justify-center rounded-md bg-surface-muted text-sm font-bold">{index + 1}</span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2 text-sm font-semibold">
                    <span className="truncate">{p.name}</span>
                    {(p.captain || p.viceCaptain) && (
                      <span className="num rounded bg-primary/15 px-1.5 py-0.5 text-[10px] font-bold text-primary">{p.captain ? "C" : "VC"}</span>
                    )}
                  </span>
                  {p.position && <span className="block text-xs text-muted-foreground">{p.position}</span>}
                </span>
                {p.jerseyNumber !== null && <span className="num shrink-0 text-sm font-semibold text-muted-foreground">#{p.jerseyNumber}</span>}
              </Link>
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
}
