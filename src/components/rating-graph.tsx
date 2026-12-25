import { useMemo, useState } from "react";
import { Card } from "@/components/app-shell";
import { ClubLink } from "@/components/profile-links";
import { TeamCrest } from "@/components/team-badge";
import { formatShortDate } from "@/lib/league";
import { ratingHistory, type RankingData } from "@/lib/power-rankings";
import { cn } from "@/lib/utils";

const ordinal = (n: number) => `${n}${n === 1 ? "st" : n === 2 ? "nd" : n === 3 ? "rd" : "th"}`;

/** Every club's rating after each match and transfer day, as a card with a badge for each club. */
export function RatingGraph({ data, teamName }: { data: RankingData; teamName: (slug: string) => string }) {
  if (data.transfers.length === 0 && !data.matches.some((m) => m.season === data.season && m.status === "completed")) return null;
  return <Card title="Rating graph"><div className="px-4 py-4"><RatingGraphBody data={data} teamName={teamName} /></div></Card>;
}

/** One club stands out in green; the rest stay grey behind it. `only` fixes that club, for its own page. */
export function RatingGraphBody({ data, teamName, only }: { data: RankingData; teamName: (slug: string) => string; only?: string }) {
  const history = useMemo(() => ratingHistory(data), [data]);
  const [picked, setPicked] = useState<string | null>(null);
  const [point, setPoint] = useState<number | null>(null);

  const last = history.length - 1;
  if (last < 1) return null;
  const at = Math.min(point ?? last, last);
  const moment = history[at]!;
  const club = moment.clubs.find((c) => c.slug === (only ?? picked))?.slug ?? history[last]!.clubs[0]!.slug;
  const selected = moment.clubs.find((c) => c.slug === club)!;

  const all = history.flatMap((h) => h.clubs.map((c) => c.rating));
  const low = Math.max(0, Math.floor(Math.min(...all) / 20) * 20);
  const high = Math.min(100, Math.ceil(Math.max(...all) / 20) * 20);
  const ticks = Array.from({ length: (high - low) / 20 + 1 }, (_, i) => low + i * 20);
  const x = (index: number) => (index / last) * 100;
  const y = (rating: number) => 100 - ((rating - low) / Math.max(1, high - low)) * 100;
  const line = (slug: string) => history.map((h, i) => `${x(i)},${y(h.clubs.find((c) => c.slug === slug)!.rating)}`).join(" ");
  const dayName = (day: string) => (day === "" ? "Season start" : formatShortDate(day));
  const slugs = [...data.clubs.filter((slug) => slug !== club), club];

  return (
      <div className="space-y-4">
        {!only && <div role="group" aria-label="Choose a club" className="grid grid-cols-3 gap-2 sm:grid-cols-6">
          {data.clubs.map((slug) => (
            <button key={slug} type="button" aria-pressed={slug === club} aria-label={teamName(slug)} onClick={() => setPicked(slug)}
              className={cn("flex min-h-11 items-center justify-center gap-2 rounded-md border px-2 transition-colors", slug === club ? "border-primary bg-primary/10" : "border-border hover:bg-accent")}>
              <TeamCrest slug={slug} link={false} className="size-6" />
              <span className="num text-sm font-bold">{moment.clubs.find((c) => c.slug === slug)!.rating.toFixed(1)}</span>
            </button>
          ))}
        </div>}
        <p className="text-sm" aria-live="polite">
          <ClubLink slug={club} className="font-bold">{teamName(club)}</ClubLink>
          <span className="text-muted-foreground"> were {ordinal(selected.rank)} with <span className="num font-bold text-primary">{selected.rating.toFixed(1)}</span>, {moment.day === "" ? "at the start of the season" : `on ${formatShortDate(moment.day)}`}</span>
        </p>
        <div className="flex">
          <div aria-hidden="true" className="num relative mr-2 h-52 w-6 shrink-0 text-right text-[11px] text-muted-foreground">
            {ticks.map((tick) => <span key={tick} className="absolute right-0 -translate-y-1/2" style={{ top: `${y(tick)}%` }}>{tick}</span>)}
          </div>
          <div className="relative mr-1.5 h-52 min-w-0 flex-1">
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" className="absolute inset-0 size-full overflow-visible">
              {ticks.map((tick) => <line key={tick} x1="0" x2="100" y1={y(tick)} y2={y(tick)} vectorEffect="non-scaling-stroke" className="stroke-border" strokeWidth="1" />)}
              <line x1={x(at)} x2={x(at)} y1="0" y2="100" vectorEffect="non-scaling-stroke" className="stroke-muted-foreground" strokeWidth="1" />
              {slugs.map((slug) => (
                <polyline key={slug} points={line(slug)} fill="none" vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round"
                  className={slug === club ? "stroke-primary" : "stroke-muted-foreground/45"} strokeWidth={slug === club ? 3 : 1.5} />
              ))}
            </svg>
            <span aria-hidden="true" className="absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-surface bg-primary" style={{ left: `${x(at)}%`, top: `${y(selected.rating)}%` }} />
            <input type="range" min={0} max={last} step={1} value={at} onChange={(e) => setPoint(Number(e.target.value))} aria-label="Move through the season" aria-valuetext={`${dayName(moment.day)}: ${teamName(club)} ${selected.rating.toFixed(1)}`}
              className="peer absolute inset-0 m-0 size-full cursor-pointer touch-pan-y opacity-0" />
            <span aria-hidden="true" className="pointer-events-none absolute -inset-1 rounded-md peer-focus-visible:ring-2 peer-focus-visible:ring-ring" />
          </div>
        </div>
        <div className="flex justify-between gap-3 pl-8 text-[11px] text-muted-foreground"><span>{dayName(history[0]!.day)}</span><span>{dayName(history[last]!.day)}</span></div>
        <p className="text-xs text-muted-foreground">{!only && "Tap a club to highlight it. "}Slide across the graph to see {only ? `${teamName(only)}'s rating` : "every rating"} on that day. Each step is a day with matches or transfers.</p>
      </div>
  );
}
