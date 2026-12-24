import { useMemo, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { Card } from "@/components/app-shell";
import { LineupPitch } from "@/components/lineup-pitch";
import { useSeason } from "@/components/season-context";
import { TableForm } from "@/components/table-form";
import { TeamCrest } from "@/components/team-badge";
import { Button } from "@/components/ui/button";
import { bestLineup } from "@/lib/best-lineup";
import { useClubs } from "@/lib/club-data";
import { clubsForSeason } from "@/lib/clubs";
import type { Match, Player } from "@/lib/league";
import { useLeague } from "@/lib/league-data";
import { formatCr } from "@/lib/market-value";
import { clubPreview, clubStanding, playersToWatch, previewMatches, recentStats, seasonUnderWay, type RecentStats } from "@/lib/match-preview";
import { cn } from "@/lib/utils";

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

type Side = "home" | "away";

/** One stat for both clubs. With `values`, a bar grows out from the middle for each club, sized against the larger number. */
function CompareRow({ label, home, away, better, values }: { label: string; home: ReactNode; away: ReactNode; better?: Side | null; values?: [number | null, number | null] }) {
  const largest = Math.max(0, ...(values ?? []).map((v) => v ?? 0));
  const number = (side: Side) => cn("num min-w-0 text-[15px] font-bold", side === "away" && "text-right", better === side && "text-primary");
  const bar = (side: Side, value: number | null) => (
    <span className={cn("flex h-1.5 overflow-hidden rounded-full bg-border", side === "home" && "justify-end")}>
      <span className={cn("h-full rounded-full", better === side ? "bg-primary" : "bg-muted-foreground")} style={{ width: `${largest > 0 ? ((value ?? 0) / largest) * 100 : 0}%` }} />
    </span>
  );
  return (
    <div role="row" className="px-4 py-3">
      <div role="presentation" className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3">
        <span role="cell" className={number("home")}>{home}</span>
        <span role="rowheader" className="text-center text-[13px] text-muted-foreground">{label}</span>
        <span role="cell" className={number("away")}>{away}</span>
      </div>
      {values && <div aria-hidden="true" className="mt-2 grid grid-cols-2 gap-1">{bar("home", values[0])}{bar("away", values[1])}</div>}
    </div>
  );
}

/** Which side has the better number, or null when they are level or one is missing. */
function betterSide(home: number | null, away: number | null, lowerWins = false): "home" | "away" | null {
  if (home === null || away === null || home === away) return null;
  return home > away !== lowerWins ? "home" : "away";
}

function WatchList({ players, noMatches }: { noMatches: string; players: { player: Player; stats: RecentStats }[] }) {
  if (players.length === 0) return <p className="py-2 text-sm text-muted-foreground">No players in this squad yet.</p>;
  return (
    <ul className="divide-y divide-border">
      {players.map(({ player, stats }) => (
        <li key={player.id}>
          <Link to="/players/$playerSlug" params={{ playerSlug: player.slug }} className="flex items-center gap-3 py-3 text-sm transition-colors hover:text-primary">
            <span className="num flex size-9 shrink-0 items-center justify-center rounded-full border-2 border-primary bg-surface-muted text-xs font-black">{player.jerseyNumber ?? "–"}</span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold">{player.name}{player.position && <span className="ml-2 text-xs font-normal text-muted-foreground">{player.position}</span>}</span>
              <span className="mt-0.5 block text-xs text-muted-foreground">
                {stats.played === 0
                  ? `${noMatches}${player.marketValue ? ` · ${player.marketValue}` : ""}`
                  : `${plural(stats.goals, "goal")}, ${plural(stats.assists, "assist")}${stats.potm > 0 ? `, ${stats.potm}× player of the match` : ""} in ${stats.played === 1 ? "last match" : `last ${stats.played} matches`}`}
              </span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** What to expect from an upcoming fixture: how the clubs compare, who is in form and who might start. */
export function MatchPreview({ match, onOpenLineup }: { match: Match; onOpenLineup: () => void }) {
  const { season, setSeason } = useSeason();
  const { squad, allMatches, loading } = useLeague();
  const { allClubs, teamName } = useClubs();
  const [side, setSide] = useState<"home" | "away">("home");
  const sameSeason = Number(season) === match.season;

  const data = useMemo(() => {
    if (!sameSeason) return null;
    const recent = previewMatches(allMatches, match.season);
    const started = seasonUnderWay(allMatches, match.season);
    // Until matchday 1 is finished, early results don't change the prediction either.
    const lineupMatches = started ? allMatches : allMatches.filter((m) => m.season < match.season);
    const clubs = clubsForSeason(allClubs, match.season);
    const before = clubsForSeason(allClubs, match.season - 1);
    const build = (slug: string) => {
      const players = squad(slug);
      return {
        ...clubPreview(slug, players, recent),
        standing: clubStanding(slug, allMatches, match.season, clubs, before),
        watch: playersToWatch(players, recent),
        lineup: bestLineup(players, lineupMatches, slug, match.season),
        hasPlayers: players.length > 0,
      };
    };
    return { recent, started, home: build(match.homeSlug), away: build(match.awaySlug) };
  }, [sameSeason, squad, allMatches, allClubs, match.season, match.homeSlug, match.awaySlug]);

  if (loading) return null;
  // Squads and values belong to the season being viewed, so an older season can't preview this match.
  if (!data) {
    return (
      <Card title="Match preview">
        <div className="space-y-3 px-4 py-6 text-center text-sm text-muted-foreground">
          <p>You are viewing Season {season}. Switch to Season {match.season} to see this preview.</p>
          <Button type="button" size="sm" onClick={() => setSeason(String(match.season))}>View Season {match.season}</Button>
        </div>
      </Card>
    );
  }

  const { home, away, recent, started } = data;
  const statsSeason = started ? match.season : match.season - 1;
  const club = side === "home" ? home : away;
  const lineupNamed = match.lineups.some((entry) => entry.side === side && entry.role === "starter");
  const goals = (n: number | null) => (n === null ? "–" : n.toFixed(1));

  return (
    <>
      <Card title="How they compare">
        <div className="flex items-center justify-between gap-3 px-4 pt-4 text-sm font-semibold">
          <span className="flex min-w-0 items-center gap-2"><TeamCrest slug={match.homeSlug} className="size-6" /><span className="truncate">{teamName(match.homeSlug)}</span></span>
          <span className="flex min-w-0 items-center gap-2"><span className="truncate">{teamName(match.awaySlug)}</span><TeamCrest slug={match.awaySlug} className="size-6" /></span>
        </div>
        <div role="table" aria-label="How they compare" className="mt-1 divide-y divide-border">
          <CompareRow label={started ? "League position" : "Last season"} home={home.standing.label} away={away.standing.label} better={betterSide(home.standing.rank, away.standing.rank, true)} />
          <CompareRow label="Goals per match" home={goals(home.scored)} away={goals(away.scored)} better={betterSide(home.scored, away.scored)} values={[home.scored, away.scored]} />
          <CompareRow label="Conceded per match" home={goals(home.conceded)} away={goals(away.conceded)} better={betterSide(home.conceded, away.conceded, true)} values={[home.conceded, away.conceded]} />
          <CompareRow label="Squad value" home={formatCr(home.squadValue)} away={formatCr(away.squadValue)} better={betterSide(home.squadValue, away.squadValue)} values={[home.squadValue, away.squadValue]} />
          <CompareRow label="Top five average" home={formatCr(home.topFiveValue)} away={formatCr(away.topFiveValue)} better={betterSide(home.topFiveValue, away.topFiveValue)} values={[home.topFiveValue, away.topFiveValue]} />
        </div>
        <div className="space-y-3 border-t border-border px-4 py-4">
          <h3 className="text-xs font-bold uppercase text-muted-foreground">Form</h3>
          {[home, away].map((c) => (
            <div key={c.slug} className="flex items-center justify-between gap-3 text-sm">
              <span className="min-w-0 truncate font-semibold">{teamName(c.slug)}</span>
              {c.recent.length > 0 ? <TableForm matches={recent} teamSlug={c.slug} /> : <span className="text-xs text-muted-foreground">No matches yet</span>}
            </div>
          ))}
          {(home.recent.length > 0 || away.recent.length > 0) && (
            <p className="text-xs text-muted-foreground">Form and goals come from each club's last five Season {statsSeason} matches.{!started && ` They switch to Season ${match.season} once matchday 1 is finished.`}</p>
          )}
        </div>
      </Card>

      <Card title="Players to watch">
        <div className="grid gap-x-6 gap-y-4 px-4 py-4 sm:grid-cols-2">
          {[home, away].map((c) => (
            <section key={c.slug} className="min-w-0">
              <h3 className="flex items-center gap-2 text-xs font-bold uppercase text-muted-foreground"><TeamCrest slug={c.slug} className="size-5" />{teamName(c.slug)}</h3>
              <WatchList players={c.watch} noMatches={`No Season ${statsSeason} matches`} />
            </section>
          ))}
        </div>
      </Card>

      <Card title="Likely lineups" action={!lineupNamed && club.hasPlayers ? <span className="num text-xs font-semibold text-muted-foreground">{club.lineup.formation}</span> : undefined}>
        <div className="space-y-4 px-4 py-4">
          <div role="group" aria-label="Choose a club" className="grid grid-cols-2 gap-2">
            {(["home", "away"] as const).map((s) => {
              const slug = s === "home" ? match.homeSlug : match.awaySlug;
              return <Button key={s} type="button" size="sm" variant={side === s ? "default" : "outline"} aria-pressed={side === s} onClick={() => setSide(s)} className="min-w-0"><span className="truncate">{teamName(slug)}</span></Button>;
            })}
          </div>
          {lineupNamed ? (
            <div className="space-y-3 py-4 text-center text-sm text-muted-foreground">
              <p>{teamName(club.slug)}'s lineup has been announced.</p>
              <Button type="button" size="sm" variant="outline" onClick={onOpenLineup}>View lineup</Button>
            </div>
          ) : !club.hasPlayers ? (
            <p className="py-6 text-center text-sm text-muted-foreground">No players in this squad yet.</p>
          ) : (
            <>
              <LineupPitch goalkeeper={club.lineup.goalkeeper} rows={club.lineup.rows} stats={(player) => recentStats(player.id, recent)} />
              <p className="text-xs text-muted-foreground">
                A prediction based on {club.lineup.usesStats ? "this season's performances" : "positions and market values"}, not the club's announced lineup. Goals and assists are from each player's last five Season {statsSeason} matches.
              </p>
            </>
          )}
        </div>
      </Card>
    </>
  );
}
