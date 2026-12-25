import { useMemo } from "react";
import { Link } from "@tanstack/react-router";
import { Card } from "@/components/app-shell";
import { ClubLink } from "@/components/profile-links";
import { TeamCrest } from "@/components/team-badge";
import type { Match } from "@/lib/league";
import { matchChances, powerRankings } from "@/lib/power-rankings";
import { useRankingData } from "@/lib/use-power-rankings";
import { cn } from "@/lib/utils";

/** Each club's chance of winning an upcoming match, from today's Power Rankings. League matches can also be drawn. */
export function WinChance({ match, teamName }: { match: Match; teamName: (slug: string) => string }) {
  const data = useRankingData();
  const canDraw = !match.round;
  const chances = useMemo(() => {
    const { clubs } = powerRankings(data);
    const rating = (slug: string) => clubs.find((c) => c.slug === slug)?.rating;
    const [a, b] = [rating(match.homeSlug), rating(match.awaySlug)];
    return a === undefined || b === undefined ? null : matchChances(a, b, canDraw);
  }, [data, match.homeSlug, match.awaySlug, canDraw]);
  if (!chances) return null;
  const { home, draw, away } = chances;
  const club = (slug: string, chance: number, leads: boolean, right: boolean) => (
    <div className={cn("min-w-0 flex-1", right && "text-right")}>
      <span className={cn("num block text-3xl font-black", leads && "text-primary")}>{chance}%</span>
      <ClubLink slug={slug} className={cn("mt-1 max-w-full text-sm font-semibold", right && "flex-row-reverse")}><TeamCrest slug={slug} className="size-5" /><span className="truncate">{teamName(slug)}</span></ClubLink>
    </div>
  );

  return (
    <Card title="Win chances">
      <div className="px-4 py-4">
        <div className="flex items-end justify-between gap-3">
          {club(match.homeSlug, home, home > away, false)}
          {canDraw && <div className="shrink-0 text-center"><span className="num block text-lg font-bold text-muted-foreground">{draw}%</span><span className="mt-1 block text-sm text-muted-foreground">Draw</span></div>}
          {club(match.awaySlug, away, away > home, true)}
        </div>
        <div aria-hidden="true" className="mt-4 flex h-2.5 gap-0.5">
          <span className={cn("h-full rounded-l-full", home > away ? "bg-primary" : "bg-muted-foreground")} style={{ flexGrow: home }} />
          {canDraw && <span className="h-full bg-border" style={{ flexGrow: draw }} />}
          <span className={cn("h-full rounded-r-full", away > home ? "bg-primary" : "bg-muted-foreground")} style={{ flexGrow: away }} />
        </div>
        <p className="mt-3 text-xs text-muted-foreground">Based on today's <Link to="/power-rankings" className="font-semibold text-primary hover:underline">Power Rankings</Link>, so it changes with every match and transfer.</p>
      </div>
    </Card>
  );
}
