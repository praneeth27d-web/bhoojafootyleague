import { useMemo, useState, type ReactNode } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowDown, ArrowUp, ChevronDown, Minus } from "lucide-react";
import { AppShell, Card } from "@/components/app-shell";
import { ClubLink } from "@/components/profile-links";
import { TeamCrest } from "@/components/team-badge";
import { Button } from "@/components/ui/button";
import { useClubs } from "@/lib/club-data";
import { clubTrophies } from "@/lib/club-compare";
import { formatShortDate } from "@/lib/league";
import { useLeague } from "@/lib/league-data";
import { explainRating, FACTOR_LABELS, FACTORS, powerRankings, seasonMoves, type RankedPlayer, type RankingUpdate } from "@/lib/power-rankings";
import { NEW_PAGES_FROM_SEASON } from "@/lib/squad-membership";
import { useAwardHistory } from "@/lib/use-award-history";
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

const UPDATES_SHOWN = 5;
const ordinal = (n: number) => `${n}${n === 1 ? "st" : n === 2 ? "nd" : n === 3 ? "rd" : "th"}`;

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

function Update({ update, teamName }: { update: RankingUpdate; teamName: (slug: string) => string }) {
  return (
    <li className="space-y-2 px-4 py-4 text-sm">
      <p className="text-xs font-semibold text-muted-foreground">{formatShortDate(update.day)}</p>
      {update.signings.map((s) => (
        <p key={`${s.from}-${s.club}`} className="text-muted-foreground"><Names players={s.players} /> to <ClubLink slug={s.club} className="font-semibold text-foreground">{teamName(s.club)}</ClubLink>{s.from && <> from {teamName(s.from)}</>}</p>
      ))}
      {update.matches.map((m) => (
        <p key={m.id}><Link to="/matches/$matchId" params={{ matchId: m.id }} className="font-semibold hover:text-primary">{teamName(m.homeSlug)} <span className="num">{m.homeGoals}–{m.awayGoals}</span> {teamName(m.awaySlug)}</Link></p>
      ))}
      {update.moves.length === 0 ? <p className="text-xs text-muted-foreground">No positions changed.</p> : (
        <ul className="flex flex-wrap gap-2 pt-1">
          {update.moves.map((move) => (
            <li key={move.slug} className="flex items-center gap-2 rounded-md bg-surface-muted px-2.5 py-1.5 text-xs font-semibold">
              <TeamCrest slug={move.slug} className="size-5" />
              <span className={cn("num flex items-center gap-1", move.to < move.from ? "text-primary" : "text-destructive")}>
                {move.to < move.from ? <ArrowUp className="size-3" aria-label="Up" /> : <ArrowDown className="size-3" aria-label="Down" />}{ordinal(move.from)} to {ordinal(move.to)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

function Message({ children }: { children: ReactNode }) {
  return <Card><p className="px-4 py-10 text-center text-sm text-muted-foreground">{children}</p></Card>;
}

function PowerRankingsPage() {
  const { players, transfers, allMatches, season } = useLeague();
  const { teams, allClubs, teamName } = useClubs();
  const { wins } = useAwardHistory();
  const [showAll, setShowAll] = useState(false);

  const { data, rankings } = useMemo(() => {
    const input = {
      season, clubs: teams.map((t) => t.slug), players, transfers, matches: allMatches, awards: wins,
      trophies: new Map(teams.map((t) => [t.slug, clubTrophies(t.slug, allMatches, allClubs)])),
    };
    return { data: input, rankings: season < NEW_PAGES_FROM_SEASON ? null : powerRankings(input) };
  }, [season, teams, allClubs, players, transfers, allMatches, wins]);

  if (!rankings) return <AppShell title="Power Rankings"><Message>Power Rankings start from Season {NEW_PAGES_FROM_SEASON}. Choose another season in the menu.</Message></AppShell>;
  const updates = showAll ? rankings.updates : rankings.updates.slice(0, UPDATES_SHOWN);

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
                        <span className={cn("mt-0.5 block text-xs", club.canFieldTeam ? "text-muted-foreground" : "font-semibold text-destructive")}>{explainRating(club, rankings.clubs)}</span>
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

        {rankings.updates.length > 0 && (
          <Card title="What changed">
            <ol className="divide-y divide-border">{updates.map((u) => <Update key={u.day} update={u} teamName={teamName} />)}</ol>
            {rankings.updates.length > UPDATES_SHOWN && (
              <div className="border-t border-border px-4 py-3 text-center"><Button type="button" size="sm" variant="ghost" onClick={() => setShowAll(!showAll)}>{showAll ? "Show fewer" : `Show all ${rankings.updates.length} updates`}</Button></div>
            )}
          </Card>
        )}

        <Card title="How it works">
          <div className="space-y-2 px-4 py-4 text-sm text-muted-foreground">
            <p>Each club gets a rating out of 99, worked out again after every match and transfer. For each part, 60 is the league average.</p>
            <ul className="list-disc space-y-1.5 pl-5">
              <li><strong className="text-foreground">Average value (40%):</strong> the average market value of every player in the squad. With fewer than five players, the total is divided by 5.</li>
              <li><strong className="text-foreground">Results (25%):</strong> wins, margins and how strong the opponent was. Newer matches count more, and last season counts less if its players have left.</li>
              <li><strong className="text-foreground">Player performances (15%):</strong> goals, assists, player of the match, saves, penalties, own goals and cards, plus goals conceded for defenders and goalkeepers. They follow a player to a new club.</li>
              <li><strong className="text-foreground">League points (up to 10%):</strong> grows as this season's matches are played.</li>
              <li><strong className="text-foreground">Awards and trophies (5%)</strong> and <strong className="text-foreground">squad depth (5%)</strong>.</li>
            </ul>
            <p>A club with fewer than five players loses 15 points, because it can't field a team.</p>
          </div>
        </Card>
      </div>
    </AppShell>
  );
}
