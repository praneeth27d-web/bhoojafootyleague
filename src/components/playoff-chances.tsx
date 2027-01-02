import { useMemo } from "react";
import { Link } from "@tanstack/react-router";
import { Card } from "@/components/app-shell";
import { LiveBadge, useNow } from "@/components/live-match";
import { TeamCrest } from "@/components/team-badge";
import { useClubs } from "@/lib/club-data";
import { useLeague } from "@/lib/league-data";
import { chancesNow } from "@/lib/live-chances";
import { chancePercent, playoffChances, type Chance } from "@/lib/playoff-chances";
import { lineupRatings, lineupsReady, powerRankings, type MatchChances } from "@/lib/power-rankings";
import { useRankingData } from "@/lib/use-power-rankings";
import { cn } from "@/lib/utils";

/** The whole season is played out again this often while a match is live. */
const REFRESH_MS = 15_000;

function Percent({ chance, main }: { chance: Chance; main?: boolean }) {
  const settled = chance.settled !== "open";
  return (
    <td className={cn("num px-2 py-3 text-right last:pr-4", main ? "text-base font-black" : "text-muted-foreground", chance.settled === "yes" && "font-bold text-primary", settled && chance.settled === "no" && "text-muted-foreground/60")}>
      {chance.settled === "yes" ? <span aria-label="Certain">✓</span> : chance.settled === "no" ? <span aria-label="No longer possible">✕</span> : `${chancePercent(chance)}%`}
    </td>
  );
}

/** Each club's chance of the playoffs, of finishing first and of winning the Final. */
export function PlayoffChances() {
  const data = useRankingData();
  const { teams, teamName } = useClubs();
  const { matches, knockouts } = useLeague();
  const playing = useMemo(() => [...matches, ...knockouts].filter((m) => m.status === "live"), [matches, knockouts]);
  /** Matches with their own chances: being played, or with both lineups in. */
  const known = useMemo(() => [...matches, ...knockouts].filter((m) => m.status === "live" || (m.status === "upcoming" && lineupsReady(m))), [matches, knockouts]);
  const now = useNow(playing.length > 0);
  const moment = playing.length > 0 ? Math.floor(now / REFRESH_MS) * REFRESH_MS : 0;
  const clubs = useMemo(() => {
    const ratings = new Map(powerRankings(data).clubs.map((c) => [c.slug, c.rating]));
    const live = new Map<string, MatchChances>(known.map((m) => [m.id, chancesNow(m, lineupRatings(data, m) ?? { home: ratings.get(m.homeSlug) ?? 60, away: ratings.get(m.awaySlug) ?? 60 }, data.matches, moment).current]));
    return playoffChances({ clubs: teams, league: matches, playoffs: knockouts, history: data.matches, ratings, live });
  }, [data, teams, matches, knockouts, known, moment]);

  if (matches.length === 0) return <Card title="Playoff chances"><p className="px-4 py-10 text-center text-sm text-muted-foreground">Chances appear once the season's fixtures are added.</p></Card>;

  return (
    <Card title="Playoff chances" action={playing.length > 0 ? <LiveBadge /> : undefined}>
      <table className="w-full text-sm">
        <caption className="sr-only">Each club's chances this season</caption>
        <thead>
          <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
            <th scope="col" className="px-4 py-2 font-semibold">Team</th>
            <th scope="col" className="px-2 py-2 text-right last:pr-4 font-semibold">Playoffs</th>
            <th scope="col" className="px-2 py-2 text-right last:pr-4 font-semibold">1st</th>
            <th scope="col" className="px-2 py-2 text-right last:pr-4 font-semibold">Title</th>
          </tr>
        </thead>
        <tbody>
          {clubs.map((club) => (
            <tr key={club.slug} className="border-b border-border last:border-0 transition-colors hover:bg-accent">
              <td className="w-full max-w-0 py-3 pl-4 pr-1">
                <Link to="/teams/$teamSlug/table" params={{ teamSlug: club.slug }} className="flex min-w-0 items-center gap-2 font-semibold leading-tight hover:opacity-80"><TeamCrest slug={club.slug} className="size-7" /><span className="min-w-0">{teamName(club.slug)}</span></Link>
              </td>
              <Percent chance={club.playoffs} main />
              <Percent chance={club.first} />
              <Percent chance={club.champion} />
            </tr>
          ))}
        </tbody>
      </table>
      <p className="border-t border-border px-4 py-3 text-xs text-muted-foreground">The rest of the season is played out 10,000 times using the <Link to="/power-rankings" className="font-semibold text-primary hover:underline">Power Rankings</Link>. 1st means top of the league table, and Title means winning the Final.</p>
    </Card>
  );
}
