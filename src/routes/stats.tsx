import { useMemo, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { AppShell, Card } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { LethalDuos } from "@/components/lethal-duos";
import { SQUAD_RULES_FROM_SEASON } from "@/lib/squad-membership";
import { TeamBadge } from "@/components/team-badge";
import { useSeason } from "@/components/season-context";
import { teams, teamName, type Player } from "@/lib/league";
import { useLeague, useLeagueRaw } from "@/lib/league-data";
import { marketValueAmount, releaseClause } from "@/lib/market-value";
import { calculatePlayerStatistics, compareStatisticValues } from "@/lib/player-statistics";
import { useSeasons } from "@/lib/seasons";
import { useAwardHistory } from "@/lib/use-award-history";
import { totwAppearances } from "@/lib/team-of-week";
import { useTeamOfWeek } from "@/lib/use-team-of-week";

const metrics = ["goals", "assists", "ga", "potm", "appearances", "totw", "marketValue", "releaseClause", "penaltyGoals", "penaltiesMissed", "penaltiesEarned", "penaltyConversion", "ownGoals", "yellowCards", "redCards", "warnings", "matchesBanned", "awards", "boot", "playmaker", "crown", "tournament", "glove", "wall"] as const;
const awardMetrics = new Set<string>(["awards", "boot", "playmaker", "crown", "tournament", "glove", "wall"]);
type Metric = (typeof metrics)[number];
type Search = { metric: Metric; club: string; season: string };

const clubSlugs = teams.map((t) => t.slug);

const metricLabel: Record<Metric, string> = {
  goals: "Goals",
  ownGoals: "Own Goals",
  assists: "Assists",
  ga: "Total G/A",
  potm: "Total POTM",
  appearances: "Appearances",
  totw: "Team of the Week",
  marketValue: "Market Value",
  releaseClause: "Release Clause",
  penaltyGoals: "Penalty Goals",
  penaltiesMissed: "Penalties Missed",
  penaltiesEarned: "Penalties Earned",
  penaltyConversion: "Penalty Conversion",
  yellowCards: "Yellow Cards",
  redCards: "Red Cards",
  warnings: "Warnings",
  matchesBanned: "Matches Banned",
  awards: "Total Awards",
  boot: "Most Golden Boots",
  playmaker: "Most Golden Playmakers",
  crown: "Most Golden Crowns",
  tournament: "Most Player of the Tournament",
  glove: "Most Golden Gloves",
  wall: "Most Golden Walls",
};

export const Route = createFileRoute("/stats")({
  validateSearch: (search: Record<string, unknown>): Search => ({
    metric: metrics.includes(search["metric"] as Metric) ? (search["metric"] as Metric) : "goals",
    club: typeof search["club"] === "string" && clubSlugs.includes(search["club"]) ? search["club"] : "all",
    season:
      search["season"] === "all" || (typeof search["season"] === "string" && /^\d+$/.test(search["season"]) && Number(search["season"]) >= 2)
        ? (search["season"] as string)
        : "",
  }),
  head: () => ({
    meta: [
      { title: "Player Stats — Bhooja Football League" },
      {
        name: "description",
        content: "BFL player profiles, appearances, goals, assists, penalties, cards and Player of the Match awards.",
      },
      { property: "og:title", content: "BFL Player Stats" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      {
        property: "og:description",
        content: "Goals, assists, total G/A and POTM awards for every BFL player.",
      },
    ],
  }),
  component: StatsPage,
});

const selectClass =
  "appearance-none rounded-md border border-border bg-surface px-3 py-2 text-sm font-medium text-foreground outline-none transition-colors hover:bg-accent focus:border-primary focus-visible:outline-none";

function StatsPage() {
  const { metric, club, season: seasonParam } = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const { season: globalSeason } = useSeason();
  const { seasons } = useSeasons();

  // The page has its own season filter; "all" combines every season except Season 1 (inaccurate data).
  const scope = seasonParam || (Number(globalSeason) >= 2 ? globalSeason : "all");
  const seasonOptions = useMemo(() => seasons.map((s) => s.number).filter((n) => n >= 2).sort((a, b) => b - a), [seasons]);

  const { players: basePlayers, allMatches } = useLeague("all");
  const [view, setView] = useState<"players" | "duos">("players");
  const raw = useLeagueRaw();
  const players = useMemo(() => {
    const statData = { ...raw, matches: raw.matches.filter((m) => (scope === "all" ? m.season >= 2 : m.season === Number(scope))) };
    return basePlayers.map((p) => ({ ...p, ...calculatePlayerStatistics(p.id, statData) }));
  }, [basePlayers, raw, scope]);

  const { counts } = useAwardHistory();
  const { picks: totwPicks } = useTeamOfWeek();
  const totwCount = (p: Player) => totwAppearances(totwPicks, p.id, scope === "all" ? "all" : Number(scope));
  const isAward = awardMetrics.has(metric);
  const awardCount = (p: Player) => {
    const c = counts.get(p.id);
    return c ? c[metric === "awards" ? "total" : (metric as keyof typeof c)] : 0;
  };
  const value = (p: Player) => metric === "totw" ? totwCount(p) : isAward ? awardCount(p) : (metric === "marketValue" || metric === "releaseClause" ? marketValueAmount(p.marketValue) : metric === "ga" ? p.goals + p.assists : (p[metric as keyof Player] as number | null) ?? -1);
  const displayValue = (p: Player) => metric === "totw" ? totwCount(p) : isAward ? awardCount(p) : metric === "releaseClause" ? releaseClause(p.marketValue) ?? "—" : metric === "penaltyConversion" ? (p.penaltyConversion === null ? "—" : `${Number(p.penaltyConversion.toFixed(1))}%`) : metric === "ga" ? p.goals + p.assists : (p[metric as keyof Player] as number | null) ?? "—";

  const rows = [...players]
    .filter((p) => club === "all" || (p.inSquad && p.teamSlug === club))
    .sort((a, b) => compareStatisticValues(value(a), value(b), "higher") || a.name.localeCompare(b.name))
    .map((p, i) => ({ ...p, pos: i + 1 }));

  const seasonFilter = (
            <label className="flex items-center gap-2">
              Season
              <select
                className={selectClass}
                value={scope}
                aria-label="Filter by season"
                onChange={(e) =>
                  navigate({
                    to: ".",
                    search: (prev) => ({ ...prev, season: e.target.value }),
                    replace: true,
                  })
                }
              >
                <option value="all">All seasons</option>
                {seasonOptions.map((n) => (
                  <option key={n} value={String(n)}>
                    Season {n}
                  </option>
                ))}
              </select>
            </label>
  );
  const hasDuos = scope === "all" || Number(scope) >= SQUAD_RULES_FROM_SEASON;
  const showDuos = hasDuos && view === "duos";

  return (
    <AppShell title="Player Stats">
      {hasDuos && (
        <div role="group" aria-label="Choose a view" className="mb-3 flex gap-2">
          <Button size="sm" variant={showDuos ? "outline" : "default"} aria-pressed={!showDuos} onClick={() => setView("players")}>Players</Button>
          <Button size="sm" variant={showDuos ? "default" : "outline"} aria-pressed={showDuos} onClick={() => setView("duos")}>Lethal Duos</Button>
        </div>
      )}
      {showDuos ? (
        <Card title="Lethal Duos" action={<div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-muted-foreground">{seasonFilter}</div>}>
          <LethalDuos matches={allMatches.filter((m) => (scope === "all" ? m.season >= 2 : m.season === Number(scope)))} players={basePlayers} />
        </Card>
      ) : (
      <Card
        title={metricLabel[metric]}
        action={
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-muted-foreground">
            {seasonFilter}
            <label className="flex items-center gap-2">
              Club
              <select
                className={selectClass}
                value={club}
                aria-label="Filter by club"
                onChange={(e) =>
                  navigate({
                    to: ".",
                    search: (prev) => ({ ...prev, club: e.target.value }),
                    replace: true,
                  })
                }
              >
                <option value="all">All Clubs</option>
                {teams.map((t) => (
                  <option key={t.slug} value={t.slug}>
                    {teamName(t.slug)}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-2">
              Filter
              <select
                className={selectClass}
                value={metric}
                aria-label="Filter by statistic"
                onChange={(e) =>
                  navigate({
                    to: ".",
                    search: (prev) => ({ ...prev, metric: e.target.value as Metric }),
                    replace: true,
                  })
                }
              >
                {metrics.map((m) => (
                  <option key={m} value={m}>
                    {metricLabel[m]}
                  </option>
                ))}
              </select>
            </label>
          </div>
        }
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[420px] text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
                <th scope="col" className="px-4 py-2 font-semibold">
                  Pos
                </th>
                <th scope="col" className="px-4 py-2 font-semibold">
                  Name
                </th>
                <th scope="col" className="px-4 py-2 font-semibold">
                  Team
                </th>
                <th scope="col" className="px-3 py-2 text-right font-semibold">
                  {metricLabel[metric]}
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((p) => (
                <tr key={p.slug} className="border-b border-border last:border-0 hover:bg-accent active:bg-accent/70">
                  <td className="num px-4 py-3 text-muted-foreground">{p.pos}</td>
                  <td className="px-4 py-3">
                    <Button
                      variant="ghost"
                      asChild
                      className="h-auto justify-start px-0 font-semibold hover:bg-transparent hover:text-primary"
                    >
                      <Link to="/players/$playerSlug" params={{ playerSlug: p.slug }} aria-label={`View stats for ${p.name}`}>
                      {p.name}
                      {p.captain && (
                        <span className="num rounded bg-primary/15 px-1.5 py-0.5 text-[10px] font-bold text-primary">
                          C
                        </span>
                      )}
                      </Link>
                    </Button>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {p.inSquad ? (
                    <Link
                      to="/teams/$teamSlug/squad"
                      params={{ teamSlug: p.teamSlug }}
                      className="inline-flex hover:opacity-80"
                      aria-label={teamName(p.teamSlug)}
                    >
                      <TeamBadge slug={p.teamSlug} />
                    </Link>
                    ) : (
                      "No club"
                    )}
                  </td>
                  <td className="num px-3 py-3 text-right font-bold">
                    {displayValue(p)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="border-t border-border px-4 py-3 text-xs text-muted-foreground">
          {isAward ? "Awards count every finished season from Season 2 onward, whatever season is selected." : "All seasons combines every season except Season 1, whose data was inaccurate."}
        </p>
      </Card>
      )}
    </AppShell>
  );
}
