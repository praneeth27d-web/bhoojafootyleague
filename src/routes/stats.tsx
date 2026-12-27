import { useMemo } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { AppShell, Card } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { TeamBadge } from "@/components/team-badge";
import { WebRatingGuide } from "@/components/web-rating-guide";
import { useClubs } from "@/lib/club-data";
import { teamName, type Player } from "@/lib/league";
import { useLeague, useLeagueRaw } from "@/lib/league-data";
import { marketValueAmount, releaseClause } from "@/lib/market-value";
import { calculatePlayerStatistics, compareStatisticValues } from "@/lib/player-statistics";
import { useAwardHistory } from "@/lib/use-award-history";
import { totwAppearances } from "@/lib/team-of-week";
import { useTeamOfWeek } from "@/lib/use-team-of-week";
import { usePlayerRatings } from "@/lib/use-player-ratings";

const metrics = ["goals", "assists", "ga", "hatTricks", "potm", "rating", "appearances", "totw", "marketValue", "releaseClause", "penaltyGoals", "penaltiesMissed", "penaltiesEarned", "penaltyConversion", "saves", "savePercentage", "penaltySaves", "penaltySaveRate", "penaltiesGivenAway", "ownGoals", "yellowCards", "redCards", "warnings", "matchesBanned", "awards", "boot", "playmaker", "crown", "tournament", "glove", "wall"] as const;
const awardMetrics = new Set<string>(["awards", "boot", "playmaker", "crown", "tournament", "glove", "wall"]);
type Metric = (typeof metrics)[number];
type Search = { metric: Metric; club: string; scope: "season" | "all" };

const metricLabel: Record<Metric, string> = {
  goals: "Goals",
  ownGoals: "Own Goals",
  assists: "Assists",
  ga: "Total G/A",
  hatTricks: "Hat-tricks",
  potm: "Total POTM",
  rating: "Web Rating",
  appearances: "Appearances",
  totw: "Team of the Week",
  marketValue: "Market Value",
  releaseClause: "Release Clause",
  penaltyGoals: "Penalty Goals",
  penaltiesMissed: "Penalties Missed",
  penaltiesEarned: "Penalties Earned",
  penaltyConversion: "Penalty Conversion",
  saves: "Saves",
  savePercentage: "Save %",
  penaltySaves: "Penalty Saves",
  penaltySaveRate: "Penalty Save %",
  penaltiesGivenAway: "Penalties Given Away",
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
    club: typeof search["club"] === "string" ? search["club"] : "all",
    scope: search["scope"] === "all" ? "all" : "season",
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
  "min-w-0 max-w-48 appearance-none truncate rounded-md border border-border bg-surface px-3 py-2 text-sm font-medium text-foreground outline-none transition-colors hover:bg-accent focus:border-primary focus-visible:outline-none";

const percent = (value: number | null) => (value === null ? "—" : `${Number(value.toFixed(1))}%`);

function StatsPage() {
  const { metric, club: clubParam, scope: chosenScope } = Route.useSearch();
  // Awards are counted over every season, so they always show all seasons. Leaving them brings back the visitor's choice.
  const isAward = awardMetrics.has(metric);
  const scope = isAward ? "all" : chosenScope;
  const navigate = useNavigate({ from: Route.fullPath });
  // "season" is the season chosen in the menu, with its own squads and market values. "all" adds up every season
  // except Season 1, whose stats are incomplete, and shows today's market values.
  const { players: seasonPlayers, season } = useLeague();
  const { players: everyone } = useLeague("all");
  const raw = useLeagueRaw();
  const players = useMemo(() => {
    if (scope === "season") return seasonPlayers;
    const statData = { ...raw, matches: raw.matches.filter((m) => m.season >= 2) };
    return everyone.map((p) => ({ ...p, ...calculatePlayerStatistics(p.id, statData) }));
  }, [scope, seasonPlayers, everyone, raw]);
  const { teams } = useClubs();
  const club = teams.some((t) => t.slug === clubParam) ? clubParam : "all";

  const { counts } = useAwardHistory();
  const { picks: totwPicks } = useTeamOfWeek();
  const totwCount = (p: Player) => totwAppearances(totwPicks, p.id, scope === "all" ? "all" : season);
  const ratingOf = usePlayerRatings();
  const rating = (p: Player) => ratingOf(p.id, scope === "all" ? "all" : season);
  const awardCount = (p: Player) => {
    const c = counts.get(p.id);
    return c ? c[metric === "awards" ? "total" : (metric as keyof typeof c)] : 0;
  };
  const value = (p: Player) => metric === "rating" ? rating(p) ?? -1 : metric === "totw" ? totwCount(p) : isAward ? awardCount(p) : (metric === "marketValue" || metric === "releaseClause" ? marketValueAmount(p.marketValue) : metric === "ga" ? p.goals + p.assists : (p[metric as keyof Player] as number | null) ?? -1);
  const displayValue = (p: Player) => metric === "rating" ? rating(p) ?? "—" : metric === "totw" ? totwCount(p) : isAward ? awardCount(p) : metric === "releaseClause" ? releaseClause(p.marketValue) ?? "—" : metric === "penaltyConversion" || metric === "penaltySaveRate" || metric === "savePercentage" ? percent(p[metric]) : metric === "ga" ? p.goals + p.assists : (p[metric as keyof Player] as number | null) ?? "—";

  const rows = [...players]
    .filter((p) => club === "all" || (p.inSquad && p.teamSlug === club))
    .sort((a, b) => compareStatisticValues(value(a), value(b), "higher") || a.name.localeCompare(b.name))
    .map((p, i) => ({ ...p, pos: i + 1 }));

  // Season 1's stats are incomplete, so they are never ranked.
  if (season < 2) {
    return (
      <AppShell title="Player Stats">
        <Card><p className="px-4 py-10 text-center text-sm text-muted-foreground">Player stats start from Season 2. Choose another season in the menu.</p></Card>
      </AppShell>
    );
  }

  return (
    <AppShell title="Player Stats" subtitle={scope === "all" ? "All seasons" : `Season ${season}`}>
      <div role="group" aria-label="Choose which seasons to count" className="mb-4 flex gap-2">
        {(["season", "all"] as const).map((option) => (
          <Button
            key={option}
            type="button"
            size="sm"
            variant={scope === option ? "default" : "outline"}
            aria-pressed={scope === option}
            disabled={isAward && option === "season"}
            onClick={() => navigate({ to: ".", search: (prev) => ({ ...prev, scope: option }), replace: true })}
          >
            {option === "all" ? "All seasons" : `Season ${season}`}
          </Button>
        ))}
      </div>
      <Card
        title={metricLabel[metric]}
        action={
          <div className="flex min-w-0 flex-wrap items-center justify-end gap-2 text-xs font-semibold text-muted-foreground">
            <label className="flex min-w-0 items-center gap-2">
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
            <label className="flex min-w-0 items-center gap-2">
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
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
                <th scope="col" className="px-2 py-2 font-semibold first:pl-4 sm:px-4">
                  Pos
                </th>
                <th scope="col" className="px-2 py-2 font-semibold first:pl-4 sm:px-4">
                  Name
                </th>
                <th scope="col" className="px-2 py-2 font-semibold first:pl-4 sm:px-4">
                  Team
                </th>
                <th scope="col" className="py-2 pl-2 pr-4 text-right sm:px-3 font-semibold">
                  {metricLabel[metric]}
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((p) => (
                <tr key={p.slug} className="border-b border-border last:border-0 hover:bg-accent active:bg-accent/70">
                  <td className="num py-3 pl-4 pr-2 text-muted-foreground sm:pr-4">{p.pos}</td>
                  <td className="px-2 py-3 sm:px-4">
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
                  <td className="px-2 py-3 text-muted-foreground sm:px-4">
                    {p.inSquad ? (
                    <Link
                      to="/teams/$teamSlug/squad"
                      params={{ teamSlug: p.teamSlug }}
                      className="inline-flex hover:opacity-80"
                      aria-label={teamName(p.teamSlug)}
                    >
                      <TeamBadge slug={p.teamSlug} nameOnPhones={false} />
                    </Link>
                    ) : (
                      "No club"
                    )}
                  </td>
                  <td className="num py-3 pl-2 pr-4 text-right sm:px-3 font-bold">
                    {displayValue(p)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {metric === "hatTricks" && (
          <p className="border-t border-border px-4 py-3 text-xs text-muted-foreground">Matches where a player scored three goals or more.</p>
        )}
        {metric === "rating" && <WebRatingGuide />}
        {(isAward || scope === "all") && (
          <p className="border-t border-border px-4 py-3 text-xs text-muted-foreground">
            {isAward ? "Awards always count every finished season from Season 2 onward." : "All seasons starts from Season 2, because Season 1's stats are incomplete."}
          </p>
        )}
      </Card>
    </AppShell>
  );
}
