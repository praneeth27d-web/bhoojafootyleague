import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowDown, ArrowUp } from "lucide-react";
import { AppShell, Card } from "@/components/app-shell";
import { RatingChange } from "@/components/club-rating";
import { LiveBadge } from "@/components/live-match";
import { ClubLink } from "@/components/profile-links";
import { QualificationLegend } from "@/components/qualification-legend";
import { TeamCrest } from "@/components/team-badge";
import { Button } from "@/components/ui/button";
import { WhatIfTransfers } from "@/components/what-if-transfers";
import { useClubs } from "@/lib/club-data";
import { qualification } from "@/lib/clubs";
import { liveScore } from "@/lib/live-match";
import type { Match } from "@/lib/league";
import { useLeague } from "@/lib/league-data";
import { NEW_PAGES_FROM_SEASON, SQUAD_RULES_FROM_SEASON } from "@/lib/squad-membership";
import { useRankingData } from "@/lib/use-power-rankings";
import { cn } from "@/lib/utils";
import { countedGuesses, openMatches, readGoals, whatIfRankings, whatIfTable, type Guess, type Guesses, type WhatIfDeal } from "@/lib/what-if";

export const Route = createFileRoute("/what-if")({
  head: () => ({
    meta: [
      { title: "What If? — Bhooja Football League" },
      { name: "description", content: "Try out scores and transfers and watch the BFL league table and Power Rankings change." },
      { property: "og:title", content: "BFL What If?" },
      { property: "og:description", content: "Try out scores and transfers and watch the league table and Power Rankings change." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: WhatIfPage,
});

const EMPTY: Guess = { home: null, away: null };

function Goals({ value, placeholder, label, onChange }: { value: number | null; placeholder: string; label: string; onChange: (goals: number | null) => void }) {
  return (
    <input type="text" inputMode="numeric" pattern="[0-9]*" autoComplete="off" value={value ?? ""} placeholder={placeholder} aria-label={label}
      onFocus={(e) => e.currentTarget.select()} onChange={(e) => onChange(readGoals(e.target.value))}
      className="num h-11 w-11 rounded-md border border-border bg-surface-muted text-center text-base font-bold text-foreground outline-none placeholder:text-muted-foreground/60 focus:border-primary focus-visible:ring-2 focus-visible:ring-ring" />
  );
}

function ScoreRow({ match, guess, onChange }: { match: Match; guess: Guess; onChange: (guess: Guess) => void }) {
  const { teamName } = useClubs();
  const live = match.status === "live" ? liveScore(match) : null;
  const club = (slug: string, home: boolean) => (
    <ClubLink slug={slug} className={cn("flex min-w-0 items-center gap-1.5 text-center text-xs font-semibold leading-tight hover:opacity-80 sm:gap-2 sm:text-sm", home ? "flex-col-reverse sm:flex-row sm:justify-end sm:text-right" : "flex-col sm:flex-row sm:text-left")}>
      {home && <span className="min-w-0">{teamName(slug)}</span>}
      <TeamCrest slug={slug} className="size-7" />
      {!home && <span className="min-w-0">{teamName(slug)}</span>}
    </ClubLink>
  );
  return (
    <li className="px-3 py-3">
      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2">
        {club(match.homeSlug, true)}
        <span className="flex items-center gap-1.5">
          <Goals value={guess.home} placeholder={live ? String(live.home) : "–"} label={`${teamName(match.homeSlug)} goals against ${teamName(match.awaySlug)}`} onChange={(home) => onChange({ ...guess, home })} />
          <Goals value={guess.away} placeholder={live ? String(live.away) : "–"} label={`${teamName(match.awaySlug)} goals against ${teamName(match.homeSlug)}`} onChange={(away) => onChange({ ...guess, away })} />
        </span>
        {club(match.awaySlug, false)}
      </div>
      {live && <p className="mt-2 text-center"><LiveBadge /></p>}
    </li>
  );
}

/** The Power Rankings with the typed scores and pretend transfers added. */
function WhatIfRankings({ guesses, deals, changed }: { guesses: Guesses; deals: WhatIfDeal[]; changed: boolean }) {
  const data = useRankingData();
  const { teamName } = useClubs();
  const clubs = useMemo(() => whatIfRankings(data, guesses, deals), [data, guesses, deals]);
  return (
    <Card title={changed ? "Your Power Rankings" : "Power Rankings"} action={<Link to="/power-rankings" className="text-xs font-semibold text-primary hover:underline">How it works</Link>}>
      <ol className="divide-y divide-border">
        {clubs.map((club) => (
          <li key={club.slug} className="flex items-center gap-2 px-4 py-2.5 text-sm">
            <span className="num w-4 shrink-0 text-muted-foreground">{club.rank}</span>
            <RatingChange places={club.change} />
            <ClubLink slug={club.slug} className="flex min-w-0 flex-1 items-center gap-2 font-semibold leading-tight hover:opacity-80"><TeamCrest slug={club.slug} className="size-7" /><span className="min-w-0">{teamName(club.slug)}</span></ClubLink>
            {club.ratingChange !== 0 && <span className={cn("num shrink-0 text-xs font-bold", club.ratingChange > 0 ? "text-primary" : "text-destructive")} aria-label={`Rating ${club.ratingChange > 0 ? "up" : "down"} ${Math.abs(club.ratingChange).toFixed(1)}`}>{club.ratingChange > 0 ? "+" : "−"}{Math.abs(club.ratingChange).toFixed(1)}</span>}
            <span className="num w-10 shrink-0 text-right font-bold" aria-label={`Rating ${club.rating.toFixed(1)} out of 99`}>{club.rating.toFixed(1)}</span>
          </li>
        ))}
      </ol>
      <p className="border-t border-border px-4 py-3 text-xs text-muted-foreground">Your scores change each club's form, and your transfers change squad values and player form. Goalscorers aren't typed here, so nobody's goals or assists are added.</p>
    </Card>
  );
}

function WhatIfPage() {
  const { season } = useLeague();
  // A new season starts with empty boxes.
  return <AppShell title="What If?" subtitle={`Season ${season}`}><WhatIf key={season} /></AppShell>;
}

function WhatIf() {
  const { matches, season } = useLeague();
  const { teams, teamName } = useClubs();
  const [guesses, setGuesses] = useState<Guesses>({});
  const [deals, setDeals] = useState<WhatIfDeal[]>([]);
  const [chosen, setChosen] = useState<number | null>(null);
  const open = useMemo(() => openMatches(matches), [matches]);
  const rows = useMemo(() => whatIfTable(matches, teams, guesses), [matches, teams, guesses]);
  const days = [...new Set(open.map((m) => m.matchday))];
  const day = chosen !== null && days.includes(chosen) ? chosen : days[0];
  const counted = countedGuesses(matches, guesses);

  const canTransfer = Number(season) >= SQUAD_RULES_FROM_SEASON;
  const noScores = <Card><p className="px-4 py-10 text-center text-sm text-muted-foreground">{matches.length ? `Every Season ${season} league match has been played.` : "Add scores here once the season's fixtures are up."}</p></Card>;
  const transfers = canTransfer && <WhatIfTransfers deals={deals} onChange={setDeals} />;
  const rankings = Number(season) >= NEW_PAGES_FROM_SEASON && <WhatIfRankings guesses={guesses} deals={deals} changed={counted > 0 || deals.length > 0} />;

  if (open.length === 0) return canTransfer ? <div className="grid gap-5 lg:grid-cols-2 lg:items-start">{transfers}{rankings}{noScores}</div> : noScores;

  return (
    <div className="grid gap-5 lg:grid-cols-2 lg:items-start">
      <div>
        <Card title={counted ? "Your table" : "League table"} action={Object.keys(guesses).length > 0 ? <Button type="button" size="sm" variant="outline" onClick={() => setGuesses({})}>Clear scores</Button> : undefined}>
          <table className="w-full text-sm">
            <caption className="sr-only">League table with your scores added</caption>
            <thead>
              <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
                <th scope="col" className="px-4 py-2 font-semibold">Pos</th>
                <th scope="col" className="px-2 py-2 font-semibold">Team</th>
                {["PL", "GD", "Pts"].map((h) => <th key={h} scope="col" className="px-2 py-2 text-right font-semibold last:pr-4">{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const place = qualification(Number(season), r.pos, rows.length);
                return (
                  <tr key={r.team.slug} className="border-b border-border last:border-0">
                    <td className="py-2.5 pr-2">
                      <span className="flex items-center gap-3">
                        <span aria-hidden="true" className={cn("block h-7 w-1 rounded-r-sm", place === "qualified" ? "bg-pos-top" : place === "playoffs" ? (Number(season) >= 3 ? "bg-pos-top" : "bg-pos-mid") : place === "eliminated" ? "bg-pos-low" : "bg-transparent")} />
                        <span className="num text-muted-foreground">{r.pos}</span>
                        {r.change !== 0 && (
                          <span className={cn("num -ml-1.5 flex items-center text-[11px] font-bold", r.change > 0 ? "text-primary" : "text-destructive")} aria-label={`${r.change > 0 ? "Up" : "Down"} ${Math.abs(r.change)}`}>
                            {r.change > 0 ? <ArrowUp className="size-3" aria-hidden="true" /> : <ArrowDown className="size-3" aria-hidden="true" />}{Math.abs(r.change)}
                          </span>
                        )}
                      </span>
                    </td>
                    <td className="w-full max-w-0 px-2 py-2.5"><ClubLink slug={r.team.slug} className="flex min-w-0 items-center gap-2 font-semibold leading-tight hover:opacity-80"><TeamCrest slug={r.team.slug} className="size-7" /><span className="min-w-0">{teamName(r.team.slug)}</span></ClubLink></td>
                    <td className="num px-2 py-2.5 text-right text-muted-foreground">{r.played}</td>
                    <td className="num px-2 py-2.5 text-right text-muted-foreground">{r.gd > 0 ? `+${r.gd}` : r.gd}</td>
                    <td className="num py-2.5 pl-2 pr-4 text-right font-bold">{r.points}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>
        <QualificationLegend />
      </div>
      <Card title="Your scores" className={canTransfer ? "lg:row-span-3" : "lg:row-span-2"}>
        <div role="group" aria-label="Choose a matchday" className="flex flex-wrap gap-2 border-b border-border px-4 py-3">
          {days.map((d) => <Button key={d} type="button" size="sm" variant={d === day ? "default" : "outline"} aria-pressed={d === day} aria-label={`Matchday ${d}`} onClick={() => setChosen(d)}>MD{d}</Button>)}
        </div>
        <ul className="divide-y divide-border">
          {open.filter((m) => m.matchday === day).map((m) => (
            <ScoreRow key={m.id} match={m} guess={guesses[m.id] ?? EMPTY} onChange={(guess) => setGuesses((all) => {
              const { [m.id]: _old, ...rest } = all;
              return guess.home === null && guess.away === null ? rest : { ...rest, [m.id]: guess };
            })} />
          ))}
        </ul>
        <p className="border-t border-border px-4 py-3 text-xs text-muted-foreground">Only you can see these scores. They clear when you leave the page.</p>
      </Card>
      {transfers}
      {rankings}
    </div>
  );
}
