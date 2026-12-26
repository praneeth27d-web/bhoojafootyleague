import { createFileRoute, Link, Outlet, useParams } from "@tanstack/react-router";
import { AppShell } from "@/components/app-shell";
import { TeamCrest } from "@/components/team-badge";
import { useSeason } from "@/components/season-context";
import { season1Name, season1Table } from "@/lib/season1";
import { getTeam } from "@/lib/league";
import { useLeague } from "@/lib/league-data";
import { NEW_PAGES_FROM_SEASON } from "@/lib/squad-membership";
import { cn } from "@/lib/utils";

const tabs = [
  { id: "table", label: "Table", to: "/teams/$teamSlug/table" },
  { id: "fixtures", label: "Fixtures", to: "/teams/$teamSlug/fixtures" },
  { id: "results", label: "Results", to: "/teams/$teamSlug/results" },
  { id: "squad", label: "Squad", to: "/teams/$teamSlug/squad" },
  { id: "hierarchy", label: "Hierarchy", to: "/teams/$teamSlug/hierarchy" },
  { id: "transfers", label: "Transfers", to: "/teams/$teamSlug/transfers" },
  { id: "finance", label: "Finance", to: "/teams/$teamSlug/finance" },
  { id: "history", label: "History", to: "/teams/$teamSlug/history" },
] as const;

export const Route = createFileRoute("/teams/$teamSlug")({
  head: ({ params }) => ({
    meta: getTeam(params.teamSlug)
      ? [
          { title: `${getTeam(params.teamSlug)!.name} — Bhooja Football League` },
          {
            name: "description",
            content: `Team page for ${getTeam(params.teamSlug)!.name} in the BFL.`,
          },
          { property: "og:title", content: `${getTeam(params.teamSlug)!.name} — BFL` },
          {
            property: "og:description",
            content: `Fixtures, results and squad for ${getTeam(params.teamSlug)!.name}.`,
          },
        ]
      : [{ title: "Club — Bhooja Football League" }],
  }),
  component: TeamLayout,
});

function TeamLayout() {
  const { teamSlug } = useParams({ from: "/teams/$teamSlug" });
  const { season } = useSeason();
  const team = getTeam(teamSlug);
  const { standings, loading } = useLeague();
  // Clubs added in League Admin are only known once the club list has loaded, so this can't be decided any earlier.
  if (!team) {
    return (
      <AppShell title={loading ? "" : "Club not found"} back>
        <p className="py-10 text-center text-sm text-muted-foreground">{loading ? "Loading club…" : "This club isn't in the league."}</p>
      </AppShell>
    );
  }
  const position = standings.find((r) => r.team.slug === teamSlug);
  const s1 = season1Table.find((r) => r.slug === teamSlug);
  const label = (season === "1" ? season1Name(teamSlug) : undefined) ?? team.name;
  const visibleTabs =
    season === "1" ? tabs.filter((t) => t.id === "table" || t.id === "squad") : tabs.filter((t) => t.id !== "hierarchy" || Number(season) >= NEW_PAGES_FROM_SEASON);

  return (
    <AppShell
      title={
        <span className="inline-flex items-center gap-3">
          <TeamCrest link={false} slug={teamSlug} className="size-10" />
          {label}
        </span>
      }
      back
      subtitle={
        season === "1"
          ? `Season 1 · Position ${s1?.pos ?? "—"} · ${s1?.points ?? 0} pts`
          : `Position ${position?.pos ?? "—"} · ${position?.points ?? 0} pts · ${position?.played ?? 0} played`
      }
    >
      <div className="mb-5 border-b border-border">
        <div className="flex gap-1 overflow-x-auto pb-0">
          {visibleTabs.map((t) => (
            <Link
              key={t.id}
              to={t.to}
              params={{ teamSlug }}
              activeOptions={{ exact: true }}
              className={cn(
                "whitespace-nowrap border-b-2 px-3 py-2 text-sm font-semibold transition-colors",
                "border-transparent text-muted-foreground hover:border-border hover:text-foreground",
                "data-[status=active]:border-primary data-[status=active]:text-primary",
              )}
            >
              {t.id === "table" && Number(season) >= NEW_PAGES_FROM_SEASON ? "Summary" : t.label}
            </Link>
          ))}
        </div>
      </div>
      <Outlet />

    </AppShell>
  );
}
