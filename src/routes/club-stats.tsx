import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { AppShell, Card } from "@/components/app-shell";
import { TeamBadge } from "@/components/team-badge";
import { computeStandings } from "@/lib/league";
import { useClubs } from "@/lib/club-data";
import { clubTrophies } from "@/lib/club-compare";
import { clubBalance, formatCr as formatBalance } from "@/lib/finance";
import { useFinance } from "@/lib/finance-data";
import { useLeague } from "@/lib/league-data";
import { formatCr, marketValueAmount, superAverageValue } from "@/lib/market-value";

export const Route = createFileRoute("/club-stats")({
  head: () => ({
    meta: [
      { title: "Club Stats — Bhooja Football League" },
      {
        name: "description",
        content: "Squad values, goals, season finishes and total points for every BFL club.",
      },
      { property: "og:title", content: "BFL Club Stats" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      {
        property: "og:description",
        content: "Total market value, goals, season finishes and total points for every BFL club.",
      },
    ],
  }),
  component: ClubStatsPage,
});

const selectClass =
  "appearance-none rounded-md border border-border bg-surface px-3 py-2 text-sm font-medium text-foreground outline-none transition-colors hover:bg-accent focus:border-primary focus-visible:outline-none";

type Row = {
  slug: string;
  totalValue: number;
  averageValue: number;
  superValue: number;
  goals: number;
  goalsConceded: number;
  averageGoals: number;
  averageGoalsConceded: number;
  gold: number;
  silver: number;
  bronze: number;
  points: number;
  finance: number;
};

const METRICS = [
  { key: "points", label: "Total Points", dir: "desc" },
  { key: "totalValue", label: "Total Market Value", dir: "desc" },
  { key: "averageValue", label: "Average Value", dir: "desc" },
  { key: "superValue", label: "Super Value", dir: "desc" },
  { key: "finance", label: "Club Finance", dir: "desc" },
  { key: "goals", label: "Goals", dir: "desc" },
  { key: "goalsConceded", label: "Goals Conceded", dir: "asc" },
  { key: "averageGoals", label: "Average Goals", dir: "desc" },
  { key: "averageGoalsConceded", label: "Average Goals Conceded", dir: "asc" },
  { key: "gold", label: "Gold", dir: "desc" },
  { key: "silver", label: "Silver", dir: "desc" },
  { key: "bronze", label: "Bronze", dir: "desc" },
] as const;

type MetricKey = (typeof METRICS)[number]["key"];

function ClubStatsPage() {
  // Squads, market values and results all belong to the season chosen in the menu.
  const { allMatches, players, season, loading } = useLeague();
  const { teams, allClubs, loading: clubsLoading } = useClubs();
  // A balance is what the club has today, so unlike the other stats it never follows the season.
  const finance = useFinance();
  const [sortBy, setSortBy] = useState<MetricKey>("points");
  const metric = METRICS.find((m) => m.key === sortBy) ?? METRICS[0];

  const rows = useMemo<Row[]>(() => {
    // Season 1 data is inaccurate and deliberately excluded.
    const league = allMatches.filter((m) => !m.round && m.season >= 2);
    const standings = computeStandings(league.filter((m) => m.season === season), teams);

    return teams.map((t) => {
      const squad = players.filter((p) => p.inSquad && p.teamSlug === t.slug);
      const total = squad.reduce((sum, p) => sum + Math.max(0, marketValueAmount(p.marketValue)), 0);
      const row = standings.find((r) => r.team.slug === t.slug);
      const medal = clubTrophies(t.slug, allMatches, allClubs);
      const played = row?.played ?? 0;
      return {
        slug: t.slug,
        totalValue: total,
        averageValue: squad.length > 0 ? total / squad.length : 0,
        superValue: superAverageValue(squad),
        goals: row?.gf ?? 0,
        goalsConceded: row?.ga ?? 0,
        averageGoals: played > 0 ? (row?.gf ?? 0) / played : 0,
        averageGoalsConceded: played > 0 ? (row?.ga ?? 0) / played : 0,
        gold: medal.gold.length,
        silver: medal.silver.length,
        bronze: medal.bronze.length,
        points: row?.points ?? 0,
        finance: finance.data ? clubBalance(t.slug, finance.data.transfers, finance.data.grants) : 0,
      };
    }).sort((a, b) => {
      const diff = metric.dir === "asc" ? a[sortBy] - b[sortBy] : b[sortBy] - a[sortBy];
      return diff || b.points - a.points || b.gold - a.gold || a.slug.localeCompare(b.slug);
    });
  }, [allMatches, players, season, sortBy, metric, teams, allClubs, finance.data]);

  if (season < 2) {
    return (
      <AppShell title="Club Stats">
        <Card><p className="px-4 py-10 text-center text-sm text-muted-foreground">Club stats start from Season 2. Choose another season in the menu.</p></Card>
      </AppShell>
    );
  }

  return (
    <AppShell title="Club Stats" subtitle={sortBy === "finance" ? "Latest balance" : `Season ${season}`}>
      <Card
        title={metric.label}
        action={
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
              Sort by
              <select
                className={selectClass}
                value={sortBy}
                aria-label="Choose the stat to sort clubs by"
                onChange={(e) => setSortBy(e.target.value as MetricKey)}
              >
                {METRICS.map((m) => (
                  <option key={m.key} value={m.key}>
                    {m.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
        }
      >
        {loading || clubsLoading ? (
          <p className="px-4 py-8 text-center text-sm text-muted-foreground">Loading club stats…</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[420px] text-sm">
              <caption className="sr-only">Club statistics by season</caption>
              <thead>
                <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <th scope="col" className="px-4 py-2 font-semibold">Pos</th>
                  <th scope="col" className="px-4 py-2 font-semibold">Club</th>
                  <th scope="col" className="px-3 py-2 text-right font-semibold">{metric.label}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => {
                  const pos = i + 1;
                  return (
                    <tr key={r.slug} className="border-b border-border last:border-0 hover:bg-accent">
                      <td className="num px-4 py-3 text-muted-foreground">{pos}</td>
                      <td className="px-4 py-3">
                        <Link
                          to="/teams/$teamSlug/table"
                          params={{ teamSlug: r.slug }}
                          className="inline-flex hover:opacity-80"
                          aria-label={`Open the ${r.slug} club page`}
                        >
                          <TeamBadge slug={r.slug} showName crestClassName="size-7" />
                        </Link>
                      </td>
                      <td className={`num px-3 py-3 text-right font-bold ${sortBy === "finance" && finance.data && r.finance < 0 ? "text-destructive" : ""}`}>
                        {sortBy === "finance"
                          ? finance.data ? formatBalance(r.finance) : finance.error ? "—" : "…"
                          : sortBy === "totalValue" || sortBy === "averageValue" || sortBy === "superValue"
                          ? formatCr(r[sortBy])
                          : sortBy === "averageGoals" || sortBy === "averageGoalsConceded"
                            ? r[sortBy].toFixed(2)
                            : r[sortBy]}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <p className="border-t border-border px-4 py-3 text-xs text-muted-foreground">
          Club Finance is the money each club has left right now, whichever season is selected. Gold, silver and bronze are playoff finishes from every season: champions, runners-up and 3rd
          place. Super Value is the
          average value of a club's five highest-valued players. Clubs are ranked by the stat chosen
          under Sort by; for Goals Conceded the lowest value is best.
        </p>
      </Card>
    </AppShell>
  );
}
