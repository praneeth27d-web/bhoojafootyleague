import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { AppShell, Card } from "@/components/app-shell";
import { RatingChange } from "@/components/club-rating";
import { RaceGraph } from "@/components/race-graph";
import { TeamCrest } from "@/components/team-badge";
import { Button } from "@/components/ui/button";
import { awardRace, RACES, raceStages, type Contender, type RaceKey } from "@/lib/award-race";
import { useLeague } from "@/lib/league-data";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/award-race")({
  head: () => ({
    meta: [
      { title: "Awards Race — Bhooja Football League" },
      { name: "description", content: "Who leads the race for each BFL award, how close the others are, and how it changed every matchday." },
      { property: "og:title", content: "BFL Awards Race" },
      { property: "og:description", content: "Who leads the race for each BFL award, and how close the others are." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AwardRacePage,
});

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
const races: Record<RaceKey, { title: string; unit: (n: number) => string }> = {
  tournament: { title: "Player of the Tournament", unit: (n) => plural(n, "point") },
  boot: { title: "Golden Boot", unit: (n) => plural(n, "goal") },
  playmaker: { title: "Golden Playmaker", unit: (n) => plural(n, "assist") },
  crown: { title: "Golden Crown", unit: (n) => `${n} G/A` },
};

function Row({ contender: c, best, leaders, seasonOver }: { contender: Contender; best: number; leaders: number; seasonOver: boolean }) {
  const first = c.place === 1;
  const gap = first ? (leaders > 1 ? "Joint leader" : "Leader") : c.behind === 0 ? "Level, fewer POTMs" : `${c.behind} behind`;
  return (
    <li>
      <Link to="/players/$playerSlug" params={{ playerSlug: c.player.slug }} className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-accent">
        <span className="flex shrink-0 flex-col items-center gap-1"><span className="num text-lg font-black">{c.place}</span><RatingChange places={c.change} /></span>
        <TeamCrest slug={c.player.teamSlug} className="size-8" />
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline justify-between gap-3">
            <span className="truncate text-sm font-bold">{c.player.name}</span>
            <span className={cn("num text-lg font-black", first && "text-primary")}>{c.value}</span>
          </span>
          <span aria-hidden="true" className="mt-1.5 block h-2 overflow-hidden rounded-full bg-muted"><span className={cn("block h-full rounded-full", first ? "bg-primary" : "bg-muted-foreground")} style={{ width: `${(c.value / best) * 100}%` }} /></span>
          <span className="mt-1.5 flex justify-between gap-3 text-xs text-muted-foreground"><span>{gap}</span>{!seasonOver && <span>{c.left === 0 ? "No league matches left" : `${c.left} league ${c.left === 1 ? "match" : "matches"} left`}</span>}</span>
        </span>
      </Link>
    </li>
  );
}

function AwardRacePage() {
  const { players, matches, knockouts, season } = useLeague();
  const [race, setRace] = useState<RaceKey>("tournament");
  const all = useMemo(() => [...matches, ...knockouts], [matches, knockouts]);
  const stages = useMemo(() => raceStages(all), [all]);
  const contenders = useMemo(() => awardRace(race, players, all), [race, players, all]);
  const { title, unit } = races[race];
  const seasonOver = knockouts.some((m) => m.round === "Final" && m.status === "completed");
  const best = contenders[0]?.value ?? 1;

  return (
    <AppShell title="Awards Race" subtitle={stages.length ? `Season ${season} · After ${stages.at(-1)!.label}` : `Season ${season}`}>
      <div className="max-w-2xl space-y-5">
        <div role="group" aria-label="Choose an award" className="flex flex-wrap gap-2">
          {RACES.map((key) => <Button key={key} type="button" size="sm" variant={key === race ? "default" : "outline"} aria-pressed={key === race} onClick={() => setRace(key)}>{races[key].title}</Button>)}
        </div>
        <Card title={title}>
          {contenders.length > 0
            ? <ol className="divide-y divide-border">{contenders.map((c) => <Row key={c.player.id} contender={c} best={best} leaders={contenders.filter((o) => o.place === 1).length} seasonOver={seasonOver} />)}</ol>
            : <p className="px-4 py-10 text-center text-sm text-muted-foreground">The race starts after the first match.</p>}
          {race === "tournament" && contenders.length > 0 && <p className="border-t border-border px-4 py-3 text-xs text-muted-foreground">3 points for each player of the match award, and 1 for each goal and assist.</p>}
        </Card>
        <RaceGraph key={`${season}-${race}`} contenders={contenders} stages={stages} unit={unit} />
      </div>
    </AppShell>
  );
}
