import { useMemo } from "react";
import { Link } from "@tanstack/react-router";
import { Card } from "@/components/app-shell";
import { ClubLink } from "@/components/profile-links";
import { TeamCrest } from "@/components/team-badge";
import type { Match } from "@/lib/league";
import { matchChance, powerRankings } from "@/lib/power-rankings";
import { useRankingData } from "@/lib/use-power-rankings";
import { cn } from "@/lib/utils";

/** Each club's chance of winning an upcoming match, from today's Power Rankings. */
export function WinChance({ match, teamName }: { match: Match; teamName: (slug: string) => string }) {
  const data = useRankingData();
  const home = useMemo(() => {
    const { clubs } = powerRankings(data);
    const rating = (slug: string) => clubs.find((c) => c.slug === slug)?.rating;
    const [a, b] = [rating(match.homeSlug), rating(match.awaySlug)];
    return a === undefined || b === undefined ? null : matchChance(a, b);
  }, [data, match.homeSlug, match.awaySlug]);
  if (home === null) return null;
  const sides = [{ slug: match.homeSlug, chance: home }, { slug: match.awaySlug, chance: 100 - home }];

  return (
    <Card title="Win chances">
      <div className="px-4 py-4">
        <div className="flex items-end justify-between gap-3">
          {sides.map(({ slug, chance }, i) => (
            <div key={slug} className={cn("min-w-0", i === 1 && "text-right")}>
              <span className={cn("num block text-3xl font-black", chance > 50 && "text-primary")}>{chance}%</span>
              <ClubLink slug={slug} className={cn("mt-1 max-w-full text-sm font-semibold", i === 1 && "flex-row-reverse")}><TeamCrest slug={slug} className="size-5" /><span className="truncate">{teamName(slug)}</span></ClubLink>
            </div>
          ))}
        </div>
        <div aria-hidden="true" className="mt-4 flex h-2.5 gap-0.5">
          {sides.map(({ slug, chance }, i) => <span key={slug} className={cn("h-full", i === 0 ? "rounded-l-full" : "rounded-r-full", chance > 50 ? "bg-primary" : "bg-muted-foreground")} style={{ width: `${chance}%` }} />)}
        </div>
        <p className="mt-3 text-xs text-muted-foreground">If there is a winner, based on today's <Link to="/power-rankings" className="font-semibold text-primary hover:underline">Power Rankings</Link>. It changes with every match and transfer.</p>
      </div>
    </Card>
  );
}
