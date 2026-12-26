import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { Card } from "@/components/app-shell";
import { MatchRows } from "@/components/league-tables";
import { TeamCrest } from "@/components/team-badge";
import { TeamOfWeekPitch } from "@/components/team-of-week-pitch";
import { TransferRows } from "@/components/transfer-rows";
import { homeMatches, topThree } from "@/lib/home-matches";
import type { Player } from "@/lib/league";
import { useLeague } from "@/lib/league-data";
import { SQUAD_RULES_FROM_SEASON } from "@/lib/squad-membership";
import { SEASON_TEAM, teamPicks, totwLabel, totwWindows } from "@/lib/team-of-week";
import { useTeamOfWeek } from "@/lib/use-team-of-week";
import { WEBS_FROM_SEASON } from "@/lib/player-web";
import { usePlayerRatings } from "@/lib/use-player-ratings";

const linkClass = "text-xs font-semibold text-primary hover:underline";

function Empty({ children }: { children: ReactNode }) {
  return <p className="px-4 py-8 text-center text-sm text-muted-foreground">{children}</p>;
}

function TopThree({ title, players, value, empty }: { title: string; players: Player[]; value: (player: Player) => number; empty: string }) {
  const top = topThree(players, value);
  return (
    <section className="px-4 py-4">
      <h3 className="mb-2 text-sm font-bold">{title}</h3>
      {top.length === 0 ? <p className="py-2 text-sm text-muted-foreground">{empty}</p> : (
        <ol>
          {top.map((entry) => (
            <li key={entry.player.id}>
              <Link to="/players/$playerSlug" params={{ playerSlug: entry.player.slug }} className="flex items-center gap-3 py-2 text-sm transition-colors hover:text-primary">
                <span className="num w-4 text-muted-foreground">{entry.place}</span>
                <TeamCrest slug={entry.player.teamSlug} className="size-5" />
                <span className="min-w-0 flex-1 truncate font-semibold">{entry.player.name}</span>
                <span className="num font-bold">{entry.value}</span>
              </Link>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

/** Everything under the table on the home page. A past season leaves out what it never had: Team of the Week and saves. */
export function HomeSections() {
  const { matches, knockouts, transfers, players, allMatches, season } = useLeague();
  const { picks, loading } = useTeamOfWeek();
  const ratingOf = usePlayerRatings();
  const { stage, upcoming, results } = homeMatches(matches, knockouts);
  const playoffs = stage === "playoffs";
  const recent = season >= SQUAD_RULES_FROM_SEASON;
  const latest = [...totwWindows(allMatches, season), SEASON_TEAM].filter((day) => teamPicks(picks, season, day).length > 0).at(-1);

  return (
    <div className="mt-6 space-y-5">
      {(recent || upcoming.length > 0) && <Card title={playoffs ? "Playoff fixtures" : "Upcoming fixtures"} action={<Link to="/fixtures-results" search={{ status: "upcoming" }} className={linkClass}>View all</Link>}>
        {upcoming.length > 0 ? <MatchRows matches={upcoming} /> : <Empty>{!playoffs ? "No upcoming fixtures yet." : results.length > 0 ? "All playoff matches have been played." : "Playoff matches haven't been added yet."}</Empty>}
      </Card>}
      <Card title={playoffs ? "Playoff results" : "Results"} action={<Link to="/fixtures-results" search={{ status: "completed" }} className={linkClass}>View all</Link>}>
        {results.length > 0 ? <MatchRows matches={results} /> : <Empty>No results yet.</Empty>}
      </Card>
      <Card title="Latest transfers" action={<Link to="/transfers" className={linkClass}>View all</Link>}>
        {transfers.length > 0 ? <TransferRows transfers={transfers.slice(0, 3)} /> : <Empty>No transfers yet.</Empty>}
      </Card>
      <Card title="Top players" action={<Link to="/awards" className={linkClass}>View awards</Link>}>
        <div className="grid divide-y divide-border sm:grid-cols-2 sm:divide-y-0">
          <TopThree title="Golden Boot" players={players} value={(p) => p.goals} empty="No goals yet." />
          <TopThree title="Golden Playmaker" players={players} value={(p) => p.assists} empty="No assists yet." />
          <TopThree title="Golden Crown" players={players} value={(p) => p.goals + p.assists} empty="No goals or assists yet." />
          {season >= WEBS_FROM_SEASON && <TopThree title="Highest Web Rating" players={players} value={(p) => ratingOf(p.id) ?? 0} empty="Web ratings need 3 games." />}
          {(recent || players.some((p) => p.saves)) && <TopThree title="Most Saves" players={players} value={(p) => p.saves ?? 0} empty="No saves recorded yet." />}
        </div>
      </Card>
      {recent && <Card title={latest === undefined ? "Team of the Week" : latest === SEASON_TEAM ? totwLabel(latest) : `Team of the Week · ${totwLabel(latest)}`} action={<Link to="/team-of-the-week" className={linkClass}>View all</Link>}>
        {latest === undefined
          ? <Empty>{loading ? "Loading…" : "No team has been picked yet."}</Empty>
          : <div className="px-4 py-4"><TeamOfWeekPitch picks={picks} season={season} matchday={latest} /></div>}
      </Card>}
    </div>
  );
}
