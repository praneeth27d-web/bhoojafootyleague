import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { AppShell, Card } from "@/components/app-shell";
import { MatchRows } from "@/components/league-tables";
import { useClubs } from "@/lib/club-data";
import { useLeague } from "@/lib/league-data";
import { filterFixtures, type Competition } from "@/lib/match-fixtures";

type Search = {
  team?: string | undefined;
  status?: "all" | "completed" | "upcoming" | undefined;
  matchday?: number | undefined;
  competition?: Competition | undefined;
};

export const Route = createFileRoute("/fixtures-results")({
  validateSearch: (search: Record<string, unknown>): Search => ({
    team: typeof search["team"] === "string" ? search["team"] : undefined,
    status:
      search["status"] === "completed" || search["status"] === "upcoming"
        ? search["status"]
        : "all",
    matchday: search["matchday"] ? Number(search["matchday"]) : undefined,
    competition:
      search["competition"] === "league" || search["competition"] === "playoffs"
        ? search["competition"]
        : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Fixtures & Results — Bhooja Football League" },
      {
        name: "description",
        content: "Every BFL fixture and result with filters by team, competition, status and matchday.",
      },
      { property: "og:title", content: "BFL Fixtures & Results" },
      {
        property: "og:description",
        content: "Completed results and upcoming fixtures for the BFL.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: FixturesResults,
});

const selectClass =
  "appearance-none rounded-md border border-border bg-surface px-3 py-2 text-sm font-medium text-foreground outline-none transition-colors hover:bg-accent focus:border-primary focus-visible:outline-none [&>option]:bg-surface [&>option]:text-foreground";

function FixturesResults() {
  const { team, status, matchday, competition } = Route.useSearch();
  const { teams } = useClubs();
  const navigate = useNavigate({ from: Route.fullPath });
  const { matches, knockouts, matchdays } = useLeague();

  const filtered = filterFixtures([...matches, ...knockouts], { team, status, matchday, competition });

  const update = (patch: Partial<Search>) =>
    navigate({ search: (prev) => ({ ...prev, ...patch }), replace: true });

  return (
    <AppShell title="Fixtures & Results">
      <Card title="Filters" className="mb-5">
        <div className="flex flex-wrap gap-3 px-4 py-4">
          <label className="flex flex-col gap-1 text-xs font-semibold text-muted-foreground">
            Team
            <select
              className={selectClass}
              value={team ?? ""}
              onChange={(e) => update({ team: e.target.value || undefined })}
            >
              <option value="">All teams</option>
              {teams.map((t) => (
                <option key={t.slug} value={t.slug}>
                  {t.name}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs font-semibold text-muted-foreground">
            Competition
            <select
              className={selectClass}
              value={competition ?? ""}
              onChange={(e) => {
                const next = (e.target.value || undefined) as Competition | undefined;
                // Playoff matches have no matchday, so the two filters can't be used together.
                update(next === "playoffs" ? { competition: next, matchday: undefined } : { competition: next });
              }}
            >
              <option value="">All matches</option>
              <option value="league">League</option>
              <option value="playoffs">Playoffs</option>
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs font-semibold text-muted-foreground">
            Status
            <select
              className={selectClass}
              value={status ?? "all"}
              onChange={(e) => update({ status: e.target.value as Search["status"] })}
            >
              <option value="all">All</option>
              <option value="completed">Completed</option>
              <option value="upcoming">Upcoming</option>
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs font-semibold text-muted-foreground">
            Matchday
            <select
              className={selectClass}
              value={matchday ?? ""}
              onChange={(e) => {
                const next = e.target.value ? Number(e.target.value) : undefined;
                update(next && competition === "playoffs" ? { matchday: next, competition: undefined } : { matchday: next });
              }}
            >
              <option value="">All matchdays</option>
              {matchdays.map((md) => (
                <option key={md} value={md}>
                  Matchday {md}
                </option>
              ))}
            </select>
          </label>
        </div>
      </Card>
      <Card title={`${filtered.length} match${filtered.length === 1 ? "" : "es"}`}>
        <MatchRows matches={filtered} />
      </Card>
    </AppShell>
  );
}
