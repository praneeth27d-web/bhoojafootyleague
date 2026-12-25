import { useMemo, type ReactNode } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowDown, ArrowUp, ChevronDown, Minus } from "lucide-react";
import { AppShell, Card } from "@/components/app-shell";
import { TeamCrest } from "@/components/team-badge";
import { useClubs } from "@/lib/club-data";
import { formatShortDate } from "@/lib/league";
import { useLeague, useLeagueRaw } from "@/lib/league-data";
import { averageValue } from "@/lib/market-value";
import { FACTOR_LABELS, FACTORS, powerRankings, seasonMoves, type RankedPlayer } from "@/lib/power-rankings";
import { NEW_PAGES_FROM_SEASON } from "@/lib/squad-membership";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/power-rankings")({
  head: () => ({
    meta: [
      { title: "Power Rankings — Bhooja Football League" },
      { name: "description", content: "Every BFL club ranked by strength, updated after each match and transfer." },
      { property: "og:title", content: "BFL Power Rankings" },
      { property: "og:description", content: "Every club ranked by strength, updated after each match and transfer." },
    ],
  }),
  component: PowerRankingsPage,
});


function Change({ places }: { places: number }) {
  if (places === 0) return <span className="flex w-8 justify-center text-muted-foreground" aria-label="No change"><Minus className="size-3.5" aria-hidden="true" /></span>;
  const Icon = places > 0 ? ArrowUp : ArrowDown;
  return (
    <span className={cn("num flex w-8 items-center justify-center gap-0.5 text-xs font-bold", places > 0 ? "text-primary" : "text-destructive")} aria-label={`${places > 0 ? "Up" : "Down"} ${Math.abs(places)}`}>
      <Icon className="size-3.5" aria-hidden="true" />{Math.abs(places)}
    </span>
  );
}

function Names({ players }: { players: RankedPlayer[] }) {
  return <>{players.map((p, i) => <span key={p.id}>{i > 0 && ", "}<Link to="/players/$playerSlug" params={{ playerSlug: p.slug }} className="font-semibold text-foreground hover:text-primary">{p.name}</Link></span>)}</>;
}

function Message({ children }: { children: ReactNode }) {
  return <Card><p className="px-4 py-10 text-center text-sm text-muted-foreground">{children}</p></Card>;
}

function PowerRankingsPage() {
  const { players, transfers, allMatches, season } = useLeague();
  const { teams, teamName } = useClubs();
  const { rosters } = useLeagueRaw();

  const { data, rankings } = useMemo(() => {
    const lastSeason = (rosters ?? []).filter((r) => r.season === season - 1);
    const input = {
      season, clubs: teams.map((t) => t.slug), players, transfers, matches: allMatches,
      lastSeasonValues: new Map(teams.map((t) => [t.slug, averageValue(lastSeason.filter((r) => r.team_slug === t.slug).map((r) => ({ marketValue: r.market_value ?? null })))])),
    };
    return { data: input, rankings: season < NEW_PAGES_FROM_SEASON ? null : powerRankings(input) };
  }, [season, teams, players, transfers, allMatches, rosters]);

  if (!rankings) return <AppShell title="Power Rankings"><Message>Power Rankings start from Season {NEW_PAGES_FROM_SEASON}. Choose another season in the menu.</Message></AppShell>;

  return (
    <AppShell title="Power Rankings" subtitle={rankings.latest ? `Season ${season} · Updated ${formatShortDate(rankings.latest)}` : `Season ${season}`}>
      <div className="max-w-2xl space-y-5">
        <Card>
          <ol className="divide-y divide-border">
            {rankings.clubs.map((club) => {
              const { joined, left } = seasonMoves(club.slug, data);
              return (
                <li key={club.slug}>
                  <details className="group">
                    <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-4 transition-colors hover:bg-accent [&::-webkit-details-marker]:hidden">
                      <span className="flex shrink-0 flex-col items-center gap-1"><span className="num text-xl font-black">{club.rank}</span><Change places={club.change} /></span>
                      <TeamCrest slug={club.slug} className="size-9" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-bold">{teamName(club.slug)}</span>
                      </span>
                      <span className="num shrink-0 text-lg font-black text-primary" aria-label={`Rating ${club.rating.toFixed(1)} out of 99`}>{club.rating.toFixed(1)}</span>
                      <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden="true" />
                    </summary>
                    <div className="space-y-4 border-t border-border bg-surface-muted px-4 py-4">
                      <dl className="space-y-3">
                        {FACTORS.filter((f) => club.scores[f] !== null).map((factor) => (
                          <div key={factor} className="grid grid-cols-[9rem_minmax(0,1fr)_1.75rem] items-center gap-3 text-xs">
                            <dt className="text-muted-foreground">{FACTOR_LABELS[factor]}</dt>
                            <dd aria-hidden="true" className="h-2 overflow-hidden rounded-full bg-muted"><span className="block h-full rounded-full bg-primary" style={{ width: `${club.scores[factor]}%` }} /></dd>
                            <dd className="num text-right font-bold">{club.scores[factor]}</dd>
                          </div>
                        ))}
                      </dl>
                      {(joined.length > 0 || left.length > 0) && (
                        <div className="space-y-1.5 border-t border-border pt-3 text-xs text-muted-foreground">
                          {joined.length > 0 && <p><span className="font-bold text-primary">In:</span> <Names players={joined} /></p>}
                          {left.length > 0 && <p><span className="font-bold text-destructive">Out:</span> <Names players={left} /></p>}
                        </div>
                      )}
                    </div>
                  </details>
                </li>
              );
            })}
          </ol>
          <p className="border-t border-border px-4 py-3 text-xs text-muted-foreground">Tap a club to see its rating in full. {rankings.latest && "Arrows show places gained or lost in the latest update."}</p>
        </Card>

        <Card title="How it works">
          <div className="space-y-2 px-4 py-4 text-sm text-muted-foreground">
            <p>Each club gets a rating out of 99, where 60 is the league average. Everything is worked out again after every match and transfer.</p>
            <ul className="list-disc space-y-1.5 pl-5">
              <li><strong className="text-foreground">Average value (50%):</strong> the average market value of every player in the squad. With fewer than five players, the total is divided by 5.</li>
              <li><strong className="text-foreground">Super value (10%):</strong> the average of the five most valuable players.</li>
              <li><strong className="text-foreground">Form (20%):</strong> the club's last five matches. Beating a more valuable team earns more, losing to a weaker one costs more, and bigger margins count for up to double.</li>
              <li><strong className="text-foreground">Player form (20%):</strong> the best five players over their own last five matches: goals, assists, player of the match, saves, penalties, own goals and cards, plus goals conceded for defenders and goalkeepers. It follows a player to a new club.</li>
            </ul>
            <p>Last five matches can include last season. A club with no matches yet is judged on the other parts.</p>
          </div>
        </Card>
      </div>
    </AppShell>
  );
}
