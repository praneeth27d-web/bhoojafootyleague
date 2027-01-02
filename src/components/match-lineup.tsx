import { createContext, useContext, useMemo, useState } from "react";
import { SaveIcon } from "@/components/save-icon";
import { ClubLink } from "@/components/profile-links";
import { TeamCrest } from "@/components/team-badge";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import assistBootLight from "@/assets/assist-boot-light.png";
import assistBootDark from "@/assets/assist-boot-dark.png";
import ownGoalSymbol from "@/assets/own-goal-symbol.png.asset.json";
import penaltyEarnedSymbol from "@/assets/penalty-earned-v2.png.asset.json";
import penaltyMissedSymbol from "@/assets/penalty-missed-v2.png.asset.json";
import { PENALTY_EVENT_LABELS, type Match, type MatchLineup } from "@/lib/league";
import { useClubs } from "@/lib/club-data";
import { debutants } from "@/lib/debuts";
import { useLeague, useLeagueRaw } from "@/lib/league-data";
import { placeStarters } from "@/lib/lineup-slots";
import { NEW_PAGES_FROM_SEASON, SQUAD_RULES_FROM_SEASON } from "@/lib/squad-membership";

type LineupView = "stats" | "value";

function SpecialBadge({ count, label, icon }: { count: number; label: string; icon: string }) {
  if (!count) return null;
  return (
    <span
      title={`${label}${count > 1 ? ` ×${count}` : ""}`}
      aria-label={`${count} ${label}`}
      className="relative flex size-6 shrink-0 rounded-full"
    >
      <img src={icon} alt="" className="size-full rounded-full object-contain" />
      {count > 1 && (
        <span className="num absolute -bottom-1 -right-1 flex size-3.5 items-center justify-center rounded-full bg-event-ink text-[8px] font-black leading-none text-event-icon-surface">
          {count}
        </span>
      )}
    </span>
  );
}

const DebutContext = createContext<ReadonlySet<string>>(new Set());

function Marker({ entry, match, view }: { entry: MatchLineup; match: Match; view: LineupView }) {
  const debut = useContext(DebutContext).has(entry.playerId);
  const replacement = entry.isReplacement && match.season >= NEW_PAGES_FROM_SEASON;
  const showStats = view === "stats";
  const goals = match.goals.filter((goal) => goal.scorerId === entry.playerId && !goal.isOwnGoal).length;
  const assists = match.goals.filter((goal) => goal.assistId === entry.playerId && !goal.isOwnGoal).length;
  const ownGoals = match.goals.filter((goal) => goal.scorerId === entry.playerId && goal.isOwnGoal).length;
  const penaltiesEarned = match.penaltyEvents.filter((event) => event.playerId === entry.playerId && event.eventType === "earned").length;
  const penaltiesMissed = match.penaltyEvents.filter((event) => event.playerId === entry.playerId && event.eventType === "missed").length;
  const cards = match.cards.filter((card) => card.playerId === entry.playerId);
  const yellowCards = cards.filter((card) => card.cardType === "yellow").length;
  const redCards = cards.filter((card) => card.cardType === "red").length;
  const secondYellowReds = cards.filter((card) => card.cardType === "second_yellow_red").length;
  return (
    <Button asChild variant="ghost" className="h-auto min-w-0 max-w-28 flex-1 flex-col gap-0 whitespace-normal px-1 py-2 text-center text-foreground">
    <Link to="/players/$playerSlug" params={{ playerSlug: entry.playerSlug }} aria-label={`View stats for ${entry.playerName}`}>
      <span className="relative flex size-16 shrink-0 items-center justify-center">
        <span className="relative flex size-11 items-center justify-center">
        <span className={`num flex size-11 items-center justify-center rounded-full border-2 bg-surface text-sm font-black shadow-sm ${replacement ? "border-destructive" : "border-primary"}`}>
          {entry.jerseyNumber ?? "–"}
        </span>
        {showStats && ownGoals > 0 && (
          <span className="pointer-events-none absolute -top-4 left-1/2 z-10 -translate-x-1/2">
            <SpecialBadge count={ownGoals} label="Own goal" icon={ownGoalSymbol.url} />
          </span>
        )}
        {showStats && penaltiesMissed > 0 && (
          <span className="pointer-events-none absolute -left-3.5 top-[42%] z-10 -translate-y-1/2">
            <SpecialBadge count={penaltiesMissed} label="Penalty missed" icon={penaltyMissedSymbol.url} />
          </span>
        )}
        {showStats && penaltiesEarned > 0 && (
          <span className="pointer-events-none absolute -right-3.5 top-[42%] z-10 -translate-y-1/2">
            <SpecialBadge count={penaltiesEarned} label="Penalty earned" icon={penaltyEarnedSymbol.url} />
          </span>
        )}
        {showStats && goals > 0 && (
          <span
            className="num absolute -bottom-1.5 -left-2 flex min-h-5 min-w-5 items-center justify-center gap-0.5 rounded-full border border-border bg-surface px-1 text-[10px] font-black leading-none shadow-sm"
            aria-label={`${goals} ${goals === 1 ? "goal" : "goals"}`}
          >
            <span aria-hidden="true">⚽</span>{goals > 1 && <span>{goals}</span>}
          </span>
        )}
        {showStats && assists > 0 && (
          <span
            className="num absolute -bottom-1.5 -right-2 flex min-h-5 min-w-5 items-center justify-center gap-0.5 rounded-full border border-border bg-surface px-1 text-[10px] font-black leading-none shadow-sm"
            aria-label={`${assists} ${assists === 1 ? "assist" : "assists"}`}
          >
            <img src={assistBootLight} alt="" className="size-3.5 object-contain dark:hidden" />
            <img src={assistBootDark} alt="" className="hidden size-3.5 object-contain dark:block" />
            {assists > 1 && <span>{assists}</span>}
          </span>
        )}
        {showStats && (yellowCards > 0 || redCards > 0 || secondYellowReds > 0) && (
          <span className="absolute -right-2 -top-1 flex items-start gap-0.5" aria-label={`${yellowCards} yellow, ${redCards} red, ${secondYellowReds} second-yellow red cards`}>
            {Array.from({ length: yellowCards }).map((_, index) => <span key={`yellow-${index}`} className="block h-4 w-2.5 rounded-[2px] border border-border bg-pos-mid shadow-sm" />)}
            {Array.from({ length: redCards }).map((_, index) => <span key={`red-${index}`} className="block h-4 w-2.5 rounded-[2px] border border-border bg-pos-low shadow-sm" />)}
            {Array.from({ length: secondYellowReds }).map((_, index) => (
              <span key={`second-yellow-${index}`} className="relative block h-4 w-4" title="Second yellow card, red card">
                <span className="absolute left-0 top-0 block h-4 w-2.5 -rotate-6 rounded-[2px] border border-border bg-pos-mid shadow-sm" />
                <span className="absolute right-0 top-0 block h-4 w-2.5 rotate-6 rounded-[2px] border border-border bg-pos-low shadow-sm" />
              </span>
            ))}
          </span>
        )}
        </span>
      </span>
      <span className="mt-3 flex w-full min-w-0 items-center justify-center gap-1 text-xs font-semibold">
        {entry.captain && <span className="num flex size-3.5 shrink-0 items-center justify-center rounded-full bg-foreground text-[8px] font-black text-background" aria-label="Captain">C</span>}
        {!entry.captain && entry.viceCaptain && <span className="num flex h-3.5 shrink-0 items-center justify-center rounded-full bg-foreground px-1 text-[8px] font-black text-background" aria-label="Vice captain">VC</span>}
        <span className="truncate">{entry.playerName}</span>
        {showStats && match.potmId === entry.playerId && <span className="shrink-0 text-primary" aria-label="Player of the match" title="Player of the match">★</span>}
      </span>
      {replacement && <span className="mt-1 rounded bg-destructive/15 px-1.5 py-0.5 text-[9px] font-black leading-none text-destructive" title="Replacement player">REP</span>}
      {debut && <span className="mt-1 rounded bg-primary/15 px-1.5 py-0.5 text-[9px] font-black leading-none text-primary" title="First match for this club">DEBUT</span>}
      {!showStats && <span className="num mt-1 rounded-full bg-primary/15 px-2 py-0.5 text-[11px] font-bold text-primary" aria-label={`Market value ${entry.marketValue ?? "not set"}`}>{entry.marketValue ?? "—"}</span>}
      {showStats && match.season >= 3 && entry.saves != null && <span className="num mt-1 inline-flex items-center gap-1 text-xs font-bold" aria-label={`${entry.saves} saves`}><SaveIcon />×{entry.saves}</span>}
    </Link>
    </Button>
  );
}

function formationRows(formation: string, players: (MatchLineup | null)[]) {
  const counts = formation.match(/\d+/g)?.map(Number).filter((count) => count > 0) ?? [];
  const validCounts = counts.reduce((total, count) => total + count, 0) === 4 ? counts : [2, 2];
  let offset = 0;
  return validCounts.map((count) => {
    const row = players.slice(offset, offset + count);
    offset += count;
    return row;
  });
}

function PitchHalf({ side, match, view }: { side: "home" | "away"; match: Match; view: LineupView }) {
  const starters = match.lineups
    .filter((entry) => entry.side === side && entry.role === "starter");
  const places = placeStarters(starters, match.season >= SQUAD_RULES_FROM_SEASON);
  const formation = side === "home" ? match.homeFormation : match.awayFormation;
  const goalkeeper = places[0];
  const rows = formationRows(formation, places.slice(1));

  const goalkeeperRow = (
    <div className="relative flex min-h-32 items-center justify-center">
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute left-1/2 h-16 w-32 -translate-x-1/2 border-x-2 border-primary/25 ${side === "home" ? "top-0 rounded-b-md border-b-2" : "bottom-0 rounded-t-md border-t-2"}`}
      />
      {goalkeeper && <div className="relative z-10 flex w-28 justify-center"><Marker entry={goalkeeper} match={match} view={view} /></div>}
    </div>
  );
  const outfieldRows = rows.map((row, index) => (
    <div key={`${side}-${index}`} className="flex min-h-28 items-center justify-evenly gap-1">
      {row.map((entry, place) => entry && <Marker key={entry.id ?? place} entry={entry} match={match} view={view} />)}
    </div>
  ));

  if (starters.length === 0) {
    return <div className="flex min-h-72 items-center justify-center px-4 text-center text-sm text-muted-foreground">Lineup not added yet.</div>;
  }

  return (
    <div className="flex min-h-80 flex-col justify-evenly px-3 py-3">
      {side === "home" ? <>{goalkeeperRow}{outfieldRows}</> : <>{[...outfieldRows].reverse()}{goalkeeperRow}</>}
    </div>
  );
}

function TeamHeader({ side, match }: { side: "home" | "away"; match: Match }) {
  const { teamName } = useClubs(match.season);
  const slug = side === "home" ? match.homeSlug : match.awaySlug;
  const formation = side === "home" ? match.homeFormation : match.awayFormation;
  return (
    <div className="flex items-center justify-between gap-2 py-3">
      <ClubLink slug={slug} className="font-bold"><TeamCrest slug={slug} className="size-7" /><span className="truncate">{teamName(slug)}</span></ClubLink>
      <span className="num shrink-0 text-xs text-muted-foreground">{formation}</span>
    </div>
  );
}

function Substitutes({ side, match, view }: { side: "home" | "away"; match: Match; view: LineupView }) {
  const { teamName } = useClubs(match.season);
  const substitutes = match.lineups
    .filter((entry) => entry.side === side && entry.role === "substitute")
    .sort((a, b) => a.positionIndex - b.positionIndex);
  const slug = side === "home" ? match.homeSlug : match.awaySlug;
  return (
    <section className="min-w-0">
      <h4 className="mb-2 text-xs font-bold uppercase text-muted-foreground"><ClubLink slug={slug}><TeamCrest slug={slug} className="size-5" />{teamName(slug)} substitutes</ClubLink></h4>
      <div className="flex min-h-16 flex-wrap gap-4">
        {substitutes.map((entry) => <Marker key={entry.id} entry={entry} match={match} view={view} />)}
        {substitutes.length === 0 && <span className="text-sm text-muted-foreground">No substitutes listed.</span>}
      </div>
    </section>
  );
}

export function MatchLineupView({ match }: { match: Match }) {
  const newPages = match.season >= NEW_PAGES_FROM_SEASON;
  const [chosen, setChosen] = useState<LineupView>("stats");
  const view = newPages ? chosen : "stats";
  const { allMatches } = useLeague("all");
  const { rosters } = useLeagueRaw();
  const debuts = useMemo(() => debutants(match, allMatches, rosters ?? []), [match, allMatches, rosters]);
  return (
    <DebutContext.Provider value={debuts}>
    <div className="space-y-5">
      {newPages && match.lineups.length > 0 && (
        <div role="group" aria-label="Lineup view" className="flex justify-center gap-2">
          <Button type="button" size="sm" variant={view === "stats" ? "default" : "outline"} aria-pressed={view === "stats"} onClick={() => setChosen("stats")}>Stats</Button>
          <Button type="button" size="sm" variant={view === "value" ? "default" : "outline"} aria-pressed={view === "value"} onClick={() => setChosen("value")}>Market value</Button>
        </div>
      )}
      <div>
        <TeamHeader side="home" match={match} />
        <div className="relative overflow-hidden rounded-md border border-primary/40 bg-surface-muted">
          <div className="pointer-events-none absolute inset-x-0 top-1/2 border-t border-primary/30" />
          <div className="pointer-events-none absolute left-1/2 top-1/2 size-24 -translate-x-1/2 -translate-y-1/2 rounded-full border border-primary/30" />
          <PitchHalf side="home" match={match} view={view} />
          <PitchHalf side="away" match={match} view={view} />
        </div>
        <TeamHeader side="away" match={match} />
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <Substitutes side="home" match={match} view={view} />
        <Substitutes side="away" match={match} view={view} />
      </div>
      {view === "stats" && <><MatchExtraEvents match={match} /><LineupLegend replacements={newPages} debuts={debuts.size > 0} /></>}
    </div>
    </DebutContext.Provider>
  );
}

function LineupLegend({ replacements, debuts }: { replacements: boolean; debuts: boolean }) {
  return (
    <section className="rounded-md border border-border bg-surface-muted px-4 py-3">
      <h3 className="mb-3 text-xs font-bold uppercase text-muted-foreground">What the symbols mean</h3>
      <ul className="flex flex-wrap items-center gap-x-5 gap-y-3 text-xs text-muted-foreground">
        <li className="flex items-center gap-2">
          <span className="num flex size-6 items-center justify-center rounded-full border-2 border-primary bg-surface text-[10px] font-black shadow-sm">4</span>
          Shirt number
        </li>
        {replacements && <li className="flex items-center gap-2">
          <span className="num flex size-6 items-center justify-center rounded-full border-2 border-destructive bg-surface text-[10px] font-black shadow-sm">4</span>
          <span className="rounded bg-destructive/15 px-1.5 py-0.5 text-[9px] font-black leading-none text-destructive">REP</span>
          Replacement player
        </li>}
        {debuts && <li className="flex items-center gap-2">
          <span className="rounded bg-primary/15 px-1.5 py-0.5 text-[9px] font-black leading-none text-primary">DEBUT</span>
          First match for this club
        </li>}
        <li className="flex items-center gap-2"><span aria-hidden="true">⚽</span>Goal</li>
        <li className="flex items-center gap-2">
          <span className="flex size-5 items-center justify-center">
            <img src={assistBootLight} alt="" className="size-4 object-contain dark:hidden" />
            <img src={assistBootDark} alt="" className="hidden size-4 object-contain dark:block" />
          </span>
          Assist
        </li>
        <li className="flex items-center gap-2"><SpecialBadge count={1} label="Own goal" icon={ownGoalSymbol.url} />Own goal</li>
        <li className="flex items-center gap-2"><SpecialBadge count={1} label="Penalty earned" icon={penaltyEarnedSymbol.url} />Penalty earned</li>
        <li className="flex items-center gap-2"><SpecialBadge count={1} label="Penalty missed" icon={penaltyMissedSymbol.url} />Penalty missed</li>
        <li className="flex items-center gap-2"><span aria-hidden="true" className="block h-4 w-2.5 rounded-[2px] border border-border bg-pos-mid shadow-sm" />Yellow card</li>
        <li className="flex items-center gap-2"><span aria-hidden="true" className="block h-4 w-2.5 rounded-[2px] border border-border bg-pos-low shadow-sm" />Red card</li>
        <li className="flex items-center gap-2">
          <span aria-hidden="true" className="relative block h-4 w-4">
            <span className="absolute left-0 top-0 block h-4 w-2.5 -rotate-6 rounded-[2px] border border-border bg-pos-mid shadow-sm" />
            <span className="absolute right-0 top-0 block h-4 w-2.5 rotate-6 rounded-[2px] border border-border bg-pos-low shadow-sm" />
          </span>
          Second yellow, then red
        </li>
        <li className="flex items-center gap-2"><span className="num flex size-4 items-center justify-center rounded-full bg-foreground text-[8px] font-black text-background">C</span>Captain</li>
        <li className="flex items-center gap-2"><span aria-hidden="true" className="text-primary">★</span>Player of the match</li>
      </ul>
    </section>
  );
}

export function MatchExtraEvents({ match }: { match: Match }) {
  const { getPlayerById } = useLeague("all");
  const playerLink = (playerId: string | null, name: string | null) => {
    const player = playerId ? getPlayerById(playerId) : undefined;
    if (!player) return <span>{name ?? "Unknown"}</span>;
    return <Button asChild variant="link" className="h-auto min-w-0 whitespace-normal p-0 text-left text-sm text-foreground"><Link to="/players/$playerSlug" params={{ playerSlug: player.slug }} aria-label={`View stats for ${player.name}`}>{name ?? player.name}</Link></Button>;
  };
  const displayedPlayers = new Set(match.lineups.map((entry) => entry.playerId));
  const goals = match.goals.filter((goal) => !displayedPlayers.has(goal.scorerId));
  const cards = match.cards.filter((event) => !displayedPlayers.has(event.playerId));
  const penalties = match.penaltyEvents.filter((event) => !displayedPlayers.has(event.playerId));
  const assists = match.goals.filter((goal) => goal.assistId && !displayedPlayers.has(goal.assistId) && !goal.isOwnGoal);
  if (!goals.length && !cards.length && !penalties.length && !assists.length) return null;
  return <div className="border-t border-border pt-4"><h3 className="mb-3 text-xs font-bold uppercase text-muted-foreground">Additional match events</h3><ul className="space-y-2 text-sm">
    {goals.map((goal) => <li key={goal.id} className="flex items-center gap-2">{goal.isOwnGoal ? <SpecialBadge count={1} label="Own goal" icon={ownGoalSymbol.url} /> : <span aria-label="Goal">⚽</span>}{playerLink(goal.scorerId, goal.scorerName)} · {goal.isOwnGoal ? "own goal" : "goal"}</li>)}
    {assists.map((goal) => <li key={`assist-${goal.id}`} className="flex items-center gap-2"><img src={assistBootLight} alt="Assist" className="size-5 object-contain dark:hidden" /><img src={assistBootDark} alt="Assist" className="hidden size-5 object-contain dark:block" />{playerLink(goal.assistId, goal.assistName)} · assist</li>)}
    {cards.map((event) => <li key={event.id} className="flex items-center gap-2"><span className="relative block h-5 w-5">{event.cardType === "second_yellow_red" && <span className="absolute left-0 top-0 h-5 w-3 -rotate-6 rounded-sm bg-pos-mid" />}<span className={`absolute right-0 top-0 h-5 w-3 rounded-sm ${event.cardType === "yellow" ? "bg-pos-mid" : "bg-pos-low"} ${event.cardType === "second_yellow_red" ? "rotate-6" : ""}`} /></span>{playerLink(event.playerId, event.playerName)} · {event.cardType === "second_yellow_red" ? "second yellow, red" : event.cardType === "red" ? "straight red" : "yellow card"}</li>)}
    {penalties.map((event) => <li key={event.id} className="flex items-center gap-2">{(event.eventType === "earned" || event.eventType === "missed") && <SpecialBadge count={1} label={PENALTY_EVENT_LABELS[event.eventType]} icon={event.eventType === "earned" ? penaltyEarnedSymbol.url : penaltyMissedSymbol.url} />}{playerLink(event.playerId, event.playerName)} · {PENALTY_EVENT_LABELS[event.eventType].toLowerCase()}</li>)}
  </ul></div>;
}