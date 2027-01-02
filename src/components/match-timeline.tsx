import { liveScore } from "@/lib/live-match";
import { SaveIcon } from "@/components/save-icon";
import { Link } from "@tanstack/react-router";
import { ArrowLeftRight, CircleDot, Flag, Goal, Hand, ShieldAlert, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ClubLink } from "@/components/profile-links";
import { TeamCrest } from "@/components/team-badge";
import { type Match } from "@/lib/league";
import { useClubs } from "@/lib/club-data";
import { useLeague } from "@/lib/league-data";
import { shootoutKicks } from "@/lib/shootout-kicks";
import { NEW_PAGES_FROM_SEASON } from "@/lib/squad-membership";
import { matchTimeline, type TimelineEvent } from "@/lib/match-timeline";

function EventIcon({ kind }: { kind: TimelineEvent["kind"] }) {
  if (kind === "save" || kind === "saved") return <SaveIcon />;
  if (kind === "yellow" || kind === "red" || kind === "second_yellow_red") {
    return <span className="relative flex h-5 w-5 shrink-0" aria-hidden="true">
      {kind === "second_yellow_red" && <span className="absolute left-0 top-0 h-4 w-2.5 -rotate-6 rounded-[2px] bg-pos-mid" />}
      <span className={`absolute right-0 top-0 h-4 w-2.5 rounded-[2px] ${kind === "yellow" ? "bg-pos-mid" : "bg-pos-low"} ${kind === "second_yellow_red" ? "rotate-6" : ""}`} />
    </span>;
  }
  const Icon = kind === "goal" ? Goal : kind === "own_goal" ? ShieldAlert : kind === "earned" ? Flag : kind === "conceded" ? TriangleAlert : kind === "substitution" ? ArrowLeftRight : CircleDot;
  return <Icon className="size-5 shrink-0 text-primary" aria-hidden="true" />;
}

export function MatchTimeline({ match }: { match: Match }) {
  const { teamName } = useClubs(match.season);
  const { getPlayerById } = useLeague("all");
  const events = matchTimeline(match);
  const kicks = match.season >= NEW_PAGES_FROM_SEASON ? shootoutKicks(match.shootout) : [];
  const lastKick = kicks.at(-1);
  function playerLink(id: string, name: string) {
    const player = getPlayerById(id);
    if (!player) return <span className="font-semibold">{name}</span>;
    return <Button asChild variant="link" className="h-auto max-w-full whitespace-normal p-0 text-left text-sm text-foreground"><Link to="/players/$playerSlug" params={{ playerSlug: player.slug }}>{name}</Link></Button>;
  }
  return <section aria-label="Match timeline">
    <div className="mb-5 flex items-center justify-between gap-4 border-b border-border pb-3">
      {[match.homeSlug, match.awaySlug].map((slug) => <ClubLink key={slug} slug={slug} className="text-xs font-bold"><TeamCrest slug={slug} className="size-6 shrink-0" /><span>{teamName(slug)}</span></ClubLink>)}
    </div>
    <p className="mb-4 text-center text-xs font-bold uppercase text-muted-foreground">Kick-off</p>
    {events.length === 0 && <p className="py-6 text-center text-sm text-muted-foreground">No match events recorded.</p>}
    <ol className="space-y-1">
      {events.map((event) => <li key={event.id} className="grid grid-cols-[minmax(0,1fr)_3rem_minmax(0,1fr)] items-center gap-2 py-3">
        <div className="col-start-2 row-start-1 flex flex-col items-center gap-1">
          <span className="num flex min-h-8 w-full items-center justify-center rounded-full border border-border bg-surface-muted text-xs font-bold" aria-label={event.time === null ? "Time not recorded" : `Minute ${event.time}`}>{event.time === null ? "–" : `${event.time}′`}</span>
          {event.score && <span className="num whitespace-nowrap text-sm font-bold text-primary" aria-label={`Score ${event.score.home}–${event.score.away}`}>{event.score.home}–{event.score.away}</span>}
        </div>
        <div className={`row-start-1 flex min-w-0 items-start gap-2 ${event.side === "home" ? "col-start-1 flex-row-reverse text-right" : "col-start-3"}`}>
          <EventIcon kind={event.kind} />
          <div className="min-w-0 break-words text-sm">
            {playerLink(event.playerId, event.playerName)}
            <p className="mt-0.5 text-xs text-muted-foreground">{event.label}</p>
            {event.assistId && event.assistName && <div className="mt-1 text-xs text-muted-foreground">Assist · {playerLink(event.assistId, event.assistName)}</div>}
          </div>
        </div>
      </li>)}
    </ol>
    {kicks.length > 0 && <section aria-label="Penalty shootout" className="mt-4 border-t border-border pt-4">
      <h3 className="mb-2 text-center text-xs font-bold uppercase text-muted-foreground">Penalty shootout</h3>
      <ol>
        {kicks.map((kick) => <li key={kick.number} className="grid grid-cols-[minmax(0,1fr)_3.5rem_minmax(0,1fr)] items-center gap-2 py-2">
          <span className="num col-start-2 row-start-1 rounded-full border border-border bg-surface-muted py-1 text-center text-xs font-bold" aria-label={`Shootout score ${kick.home}–${kick.away}`}>{kick.home}–{kick.away}</span>
          <span className={`row-start-1 flex items-center gap-2 text-sm font-semibold ${kick.side === "home" ? "col-start-1 flex-row-reverse" : "col-start-3"}`}>
            <TeamCrest slug={kick.side === "home" ? match.homeSlug : match.awaySlug} className="size-5" />
            <span className={kick.scored ? "text-primary" : "text-destructive"}>{kick.scored ? "Scored" : "Missed"}</span>
          </span>
        </li>)}
      </ol>
    </section>}
    <p className="mt-4 border-t border-border pt-4 text-center text-xs font-bold uppercase text-muted-foreground">{match.status === "live" ? <>Live · {liveScore(match).home}–{liveScore(match).away}</> : <>Full time · {match.homeGoals ?? 0}–{match.awayGoals ?? 0}{lastKick ? ` (${lastKick.home}–${lastKick.away} on penalties)` : ""}</>}</p>
  </section>;
}