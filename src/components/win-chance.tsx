import { useMemo } from "react";
import { Link } from "@tanstack/react-router";
import { Card } from "@/components/app-shell";
import { LiveBadge, useNow } from "@/components/live-match";
import { ClubLink } from "@/components/profile-links";
import { TeamCrest } from "@/components/team-badge";
import type { Match } from "@/lib/league";
import { cardCounts, liveChances, pendingPenalty, type LiveSituation } from "@/lib/live-chances";
import { liveScore, liveSeconds } from "@/lib/live-match";
import { powerRankings } from "@/lib/power-rankings";
import { tieState } from "@/lib/season-outcomes";
import { useRankingData } from "@/lib/use-power-rankings";
import { cn } from "@/lib/utils";

const NIL = { home: 0, away: 0 };

/** Each club's chance of winning, from the Power Rankings before the match and from the score and clock once it is live. */
export function WinChance({ match, teamName }: { match: Match; teamName: (slug: string) => string }) {
  const data = useRankingData();
  const live = match.status === "live";
  const now = useNow(live);
  const ratings = useMemo(() => {
    // Ratings belong to the season being viewed.
    if (data.season !== match.season) return null;
    const { clubs } = powerRankings(data);
    const rating = (slug: string) => clubs.find((c) => c.slug === slug)?.rating;
    const [home, away] = [rating(match.homeSlug), rating(match.awaySlug)];
    return home === undefined || away === undefined ? null : { home, away };
  }, [data, match.season, match.homeSlug, match.awaySlug]);
  if (!ratings) return null;

  // A second leg is about the tie, a first leg can end level, and any other playoff is settled on the day.
  const tie = tieState(match, NIL, data.matches);
  const lead = tie.total ? tie.total.home - tie.total.away : 0;
  const canDraw = !match.round || tie.leg === 1 || tie.waitingForFirstLeg;
  const before: LiveSituation = { ratings, score: NIL, lead, period: "first", seconds: 0, added: { first: 0, second: 0 }, canDraw, shootout: [] };
  const start = liveChances(before);
  const penalty = live ? pendingPenalty(match, now) : null;
  const { home, draw, away } = live ? liveChances({
    ...before, score: liveScore(match), period: match.livePeriod, seconds: liveSeconds(match.livePeriod, match.periodStartedAt, now),
    added: { first: match.extraTimeFirst ?? 0, second: match.extraTimeSecond ?? 0 }, shootout: match.shootout ?? [],
    ...cardCounts(match.cards), penalty,
  }) : start;

  const club = (slug: string, chance: number, leads: boolean, right: boolean) => (
    <div className={cn("min-w-0 flex-1", right && "text-right")}>
      <span className={cn("num block text-3xl font-black", leads && "text-primary")}>{chance}%</span>
      <ClubLink slug={slug} className={cn("mt-1 max-w-full text-sm font-semibold", right && "flex-row-reverse")}><TeamCrest slug={slug} className="size-5" /><span className="truncate">{teamName(slug)}</span></ClubLink>
    </div>
  );
  const segment = "h-full transition-[flex-grow] duration-700 motion-reduce:transition-none";

  return (
    <Card title={tie.total ? "Chances of going through" : live ? "Live win chances" : "Win chances"} action={live ? <LiveBadge /> : undefined}>
      <div className="px-4 py-4">
        <div className="flex items-end justify-between gap-3">
          {club(match.homeSlug, home, home > away, false)}
          {canDraw && <div className="shrink-0 text-center"><span className={cn("num block text-lg font-bold", draw > home && draw > away ? "text-foreground" : "text-muted-foreground")}>{draw}%</span><span className="mt-1 block text-sm text-muted-foreground">Draw</span></div>}
          {club(match.awaySlug, away, away > home, true)}
        </div>
        <div aria-hidden="true" className="mt-4 flex h-2.5 gap-0.5">
          <span className={cn(segment, "rounded-l-full", home > away ? "bg-primary" : "bg-muted-foreground")} style={{ flexGrow: home }} />
          {canDraw && <span className={cn(segment, "bg-border")} style={{ flexGrow: draw }} />}
          <span className={cn(segment, "rounded-r-full", away > home ? "bg-primary" : "bg-muted-foreground")} style={{ flexGrow: away }} />
        </div>
        {penalty && <p role="status" className="mt-3 text-sm font-bold text-primary">Penalty to {teamName(penalty === "home" ? match.homeSlug : match.awaySlug)}</p>}
        <p className="mt-3 text-xs text-muted-foreground">
          {live
            ? <>Changes with every goal, penalty, card and minute. Before kick-off: <span className="num">{teamName(match.homeSlug)} {start.home}%{canDraw && `, draw ${start.draw}%`}, {teamName(match.awaySlug)} {start.away}%</span>.</>
            : <>Based on today's <Link to="/power-rankings" className="font-semibold text-primary hover:underline">Power Rankings</Link>{tie.total && " and the first leg"}, so it changes with every match and transfer.</>}
        </p>
      </div>
    </Card>
  );
}
