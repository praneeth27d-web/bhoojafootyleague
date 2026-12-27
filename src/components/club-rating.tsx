import { useMemo } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowDown, ArrowUp, Minus } from "lucide-react";
import { Card } from "@/components/app-shell";
import { RatingGraphBody } from "@/components/rating-graph";
import { useClubs } from "@/lib/club-data";
import { formatCr } from "@/lib/market-value";
import { FACTOR_LABELS, FACTORS, powerRankings, type ClubRating, type Factor } from "@/lib/power-rankings";
import { useRankingData } from "@/lib/use-power-rankings";
import { cn } from "@/lib/utils";

/** Places gained or lost in the latest update. */
export function RatingChange({ places }: { places: number }) {
  if (places === 0) return <span className="flex w-8 justify-center text-muted-foreground" aria-label="No change"><Minus className="size-3.5" aria-hidden="true" /></span>;
  const Icon = places > 0 ? ArrowUp : ArrowDown;
  return (
    <span className={cn("num flex w-8 items-center justify-center gap-0.5 text-xs font-bold", places > 0 ? "text-primary" : "text-destructive")} aria-label={`${places > 0 ? "Up" : "Down"} ${Math.abs(places)}`}>
      <Icon className="size-3.5" aria-hidden="true" />{Math.abs(places)}
    </span>
  );
}

export const ordinal = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th"}`;

/** What a score stands for: the real value in crores where there is one, and the club's place in that part. */
function meaning(club: ClubRating, factor: Factor): string {
  const place = `${ordinal(club.places[factor]!)} in the league`;
  return factor === "value" || factor === "superValue" ? `${formatCr(club.crores[factor] * 10_000_000)} · ${place}` : place;
}

/** The parts that make up a club's rating. */
export function RatingParts({ club }: { club: ClubRating }) {
  return (
    <dl className="space-y-3">
      {FACTORS.filter((f) => club.scores[f] !== null).map((factor) => (
        <div key={factor} className="grid grid-cols-[10rem_minmax(0,1fr)_1.75rem] items-center gap-3 text-xs">
          <dt className="text-muted-foreground"><span className="block font-semibold text-foreground">{FACTOR_LABELS[factor]}</span><span className="num block">{meaning(club, factor)}</span></dt>
          <dd aria-hidden="true" className="h-2 overflow-hidden rounded-full bg-muted"><span className="block h-full rounded-full bg-primary" style={{ width: `${club.scores[factor]}%` }} /></dd>
          <dd className="num text-right font-bold">{club.scores[factor]}</dd>
        </div>
      ))}
    </dl>
  );
}

/** One club's place in the Power Rankings and its rating graph, on the club's Summary tab. */
export function ClubPowerRanking({ teamSlug }: { teamSlug: string }) {
  const data = useRankingData();
  const { teamName } = useClubs();
  const rankings = useMemo(() => powerRankings(data), [data]);
  const club = rankings.clubs.find((c) => c.slug === teamSlug);
  if (!club) return null;
  return (
    <Card title="Power ranking" className="mt-6" action={<Link to="/power-rankings" className="text-xs font-semibold text-primary hover:underline">View all</Link>}>
      <div className="space-y-5 px-4 py-4">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <span className="num text-3xl font-black">#{club.rank}</span>
            <RatingChange places={club.change} />
            <span className="text-xs text-muted-foreground">of {rankings.clubs.length} clubs</span>
          </div>
          <div className="text-right"><span className="num block text-3xl font-black text-primary">{club.rating.toFixed(1)}</span><span className="text-xs text-muted-foreground">Rating</span></div>
        </div>
        <RatingParts club={club} />
        <RatingGraphBody data={data} teamName={teamName} only={teamSlug} />
      </div>
    </Card>
  );
}
