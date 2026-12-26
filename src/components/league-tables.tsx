import { releaseClause } from "@/lib/market-value";
import { legInfo, legNumber } from "@/lib/season-outcomes";
import { LiveBadge, ShootoutDots } from "@/components/live-match";
import { liveScore } from "@/lib/live-match";
import { ArrowDown, ArrowUp } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { liveTable, type LiveRow } from "@/lib/live-table";
import { type Match, type MatchCard, type Player } from "@/lib/league";
import { formatShortDate, teamName } from "@/lib/league";
import { useLeague } from "@/lib/league-data";
import { ClubLink } from "@/components/profile-links";
import { TeamBadge, TeamCrest } from "@/components/team-badge";
import { nextMatch } from "@/lib/next-match";
import { SQUAD_RULES_FROM_SEASON } from "@/lib/squad-membership";
import { cn } from "@/lib/utils";
import { teamResult, teamResultStyles } from "@/lib/team-form";
import { TableForm } from "@/components/table-form";
import { useSeason } from "@/components/season-context";
import { WEBS_FROM_SEASON } from "@/lib/player-web";
import { usePlayerRatings } from "@/lib/use-player-ratings";
import { qualification } from "@/lib/clubs";

export function StandingsTable({ highlight, compact = true }: { highlight?: string; compact?: boolean }) {
  const { standings, matches, knockouts, teams } = useLeague();
  const { season } = useSeason();
  const live = liveTable(matches, teams);
  const rows: LiveRow[] = live ?? standings.map((row) => ({ ...row, change: 0, playing: null }));
  const showNext = !compact && Number(season) >= SQUAD_RULES_FROM_SEASON;
  const barClass = (pos: number) => {
    const q = qualification(Number(season), pos, rows.length);
    return q === "qualified" ? "bg-pos-top" : q === "playoffs" ? (Number(season) >= 3 ? "bg-pos-top" : "bg-pos-mid") : q === "eliminated" ? "bg-pos-low" : "bg-transparent";
  };
  return (
    <>
    {live && (
      <p className="flex items-center gap-2 border-b border-border px-4 py-2.5 text-xs text-muted-foreground">
        <LiveBadge /><span><strong className="text-foreground">As it stands.</strong> Changes with every goal.</span>
      </p>
    )}
    <div className="overflow-x-auto">
      <table className={cn("w-full text-sm", compact ? "" : showNext ? "min-w-[820px]" : "min-w-[760px]")}>
        <caption className="sr-only">League standings</caption>
        <thead>
          <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
            <th scope="col" className="px-4 py-2 font-semibold">
              Pos
            </th>
            <th scope="col" className={cn("py-2 font-semibold sm:px-4", compact ? "px-1" : "px-4")}>
              Team
            </th>
            {(compact ? ["GD", "Pts"] : ["PL", "W", "D", "L", "+/-", "GD", "Pts"]).map((h) => (
              <th key={h} scope="col" className="px-3 py-2 text-right font-semibold">
                {h}
              </th>
            ))}
            {!compact && <th scope="col" className="px-4 py-2 text-right font-semibold">Last matches</th>}
            {showNext && <th scope="col" className="px-4 py-2 text-center font-semibold">Next</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr
              key={r.team.slug}
              className={
                "border-b border-border last:border-0 transition-colors hover:bg-accent " +
                (highlight === r.team.slug ? "bg-primary/5" : "")
              }
            >
              <td className={cn("py-3 pl-0 sm:pr-4", compact ? "pr-2" : "pr-4")}>
                <span className="flex items-center gap-3">
                  <span
                    aria-hidden="true"
                    className={
                      "block h-7 w-1 rounded-r-sm " +
                      barClass(r.pos)
                    }
                  />
                  <span className="num text-muted-foreground">{r.pos}</span>
                  {r.change !== 0 && (
                    <span className={cn("num -ml-1.5 flex items-center text-[11px] font-bold", r.change > 0 ? "text-primary" : "text-destructive")} aria-label={`${r.change > 0 ? "Up" : "Down"} ${Math.abs(r.change)}`}>
                      {r.change > 0 ? <ArrowUp className="size-3" aria-hidden="true" /> : <ArrowDown className="size-3" aria-hidden="true" />}{Math.abs(r.change)}
                    </span>
                  )}
                </span>
              </td>
              <td className={cn("py-3 sm:px-4", compact ? "px-1" : "px-4")}>
                <span className={r.playing ? "flex min-h-8.5 items-center gap-3" : "contents"}>
                <Link
                  to="/teams/$teamSlug/table"
                  params={{ teamSlug: r.team.slug }}
                  className="inline-flex hover:opacity-80"
                  aria-label={r.team.name}
                >
                  <TeamBadge slug={r.team.slug} showName crestClassName="size-7" />
                </Link>
                {r.playing && (
                  <Link to="/matches/$matchId" params={{ matchId: r.playing.matchId }} aria-label={`Live: ${r.playing.goalsFor}–${r.playing.goalsAgainst} against ${teamName(r.playing.opponent)}`}
                    className={cn("num shrink-0 rounded px-1.5 py-0.5 text-xs font-bold transition-opacity hover:opacity-80", teamResultStyles[r.playing.goalsFor > r.playing.goalsAgainst ? "W" : r.playing.goalsFor < r.playing.goalsAgainst ? "L" : "D"].classes)}>
                    {r.playing.goalsFor}–{r.playing.goalsAgainst}
                  </Link>
                )}
                </span>
              </td>

              {!compact && [r.played, r.won, r.drawn, r.lost].map((v, i) => (
                <td key={i} className="num px-3 py-3 text-right text-muted-foreground">
                  {v}
                </td>
              ))}
              {!compact && <td className="num px-3 py-3 text-right text-muted-foreground">{r.gf}-{r.ga}</td>}
              <td className="num px-3 py-3 text-right text-muted-foreground">
                {r.gd > 0 ? `+${r.gd}` : r.gd}
              </td>
              <td className="num px-3 py-3 text-right font-bold">{r.points}</td>
              {!compact && <td className="px-4 py-3"><TableForm matches={[...matches, ...knockouts]} teamSlug={r.team.slug} /></td>}
              {showNext && <td className="px-4 py-3"><NextOpponent matches={[...matches, ...knockouts]} teamSlug={r.team.slug} /></td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
    </>
  );
}

/** Badge of the club this team plays next. Like every badge, it opens the club. */
function NextOpponent({ matches, teamSlug }: { matches: Match[]; teamSlug: string }) {
  const match = nextMatch(matches, teamSlug);
  if (!match) return <span className="block text-center text-xs text-muted-foreground">—</span>;
  const opponent = match.homeSlug === teamSlug ? match.awaySlug : match.homeSlug;
  const label = `Next match: ${teamName(opponent)}, ${formatShortDate(match.date)}`;
  return (
    <ClubLink slug={opponent} title={label} className="flex justify-center hover:opacity-80">
      <TeamCrest slug={opponent} className="size-7" />
    </ClubLink>
  );
}

export function RedCardBlocks({ cards }: { cards: MatchCard[] }) {
  if (cards.length === 0) return null;
  return (
    <span className="flex shrink-0 items-center gap-0.5" aria-label={`${cards.length} red card${cards.length === 1 ? "" : "s"}`}>
      {cards.map((card) => (
        <span
          key={card.id}
          title={`${card.playerName} — ${card.cardType === "second_yellow_red" ? "second yellow, red card" : "red card"}${card.minute ? ` · ${card.minute}'` : ""}`}
          className="block h-3.5 w-2.5 rounded-[2px] border border-border bg-pos-low shadow-sm"
        />
      ))}
    </span>
  );
}

export function MatchRows({ matches, resultTeamSlug }: { matches: Match[]; resultTeamSlug?: string }) {
  const { allMatches } = useLeague("all");
  if (matches.length === 0) {
    return (
      <p className="px-4 py-8 text-center text-sm text-muted-foreground">
        No matches match these filters.
      </p>
    );
  }
  return (
    <ul className="divide-y divide-border">
      {matches.map((m) => (
        <li key={m.id}>
          <Link
            to="/matches/$matchId"
            params={{ matchId: m.id }}
            className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 px-4 py-3 transition-colors hover:bg-accent active:bg-accent/70"
          >
            <span className="num w-12 shrink-0 break-words text-xs text-muted-foreground">{legNumber(m, allMatches) ? `Leg ${legNumber(m, allMatches)}` : m.round || `MD${m.matchday}`}</span>
            {m.status === "live" ? (
              <span className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 text-sm">
                <TeamBadge slug={m.homeSlug} nameFirst className="min-w-0 justify-end" />
                <span className="flex flex-col items-center gap-0.5">
                  <span className="num rounded-md bg-destructive/15 px-2.5 py-1 font-bold text-destructive">{liveScore(m).home}–{liveScore(m).away}</span>
                  <LiveBadge />
                </span>
                <TeamBadge slug={m.awaySlug} className="min-w-0" />
              </span>
            ) : m.status === "completed" ? (
              <span className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 text-sm">
                <span className="flex min-w-0 items-center justify-end gap-1.5">
                  <RedCardBlocks cards={m.cards.filter((c) => c.side === "home" && c.cardType !== "yellow")} />
                  <TeamBadge slug={m.homeSlug} nameFirst className="min-w-0 justify-end" />
                </span>
                <span
                  aria-label={resultTeamSlug ? `${teamResultStyles[teamResult(m, resultTeamSlug)].label}: ${m.homeGoals}–${m.awayGoals}` : undefined}
                  className={cn("num rounded-md px-2.5 py-1 font-bold", resultTeamSlug ? teamResultStyles[teamResult(m, resultTeamSlug)].classes : "bg-surface-muted")}>
                  {m.homeGoals}–{m.awayGoals}
                </span>
                <span className="flex min-w-0 items-center gap-1.5">
                  <TeamBadge slug={m.awaySlug} className="min-w-0" />
                  <RedCardBlocks cards={m.cards.filter((c) => c.side === "away" && c.cardType !== "yellow")} />
                </span>
              </span>
            ) : (
              <span className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 text-sm font-semibold">
                <TeamBadge slug={m.homeSlug} nameFirst className="min-w-0 justify-end" />
                {m.season >= SQUAD_RULES_FROM_SEASON ? (
                  <span className="flex flex-col items-center text-muted-foreground">vs<span className="text-[11px] text-primary">Preview</span></span>
                ) : (
                  <span className="text-muted-foreground">vs</span>
                )}
                <TeamBadge slug={m.awaySlug} className="min-w-0" />
              </span>
            )}
            {m.shootout?.length || (m.status === "live" && m.livePeriod === "penalties") ? <span className="col-start-2 -mt-2 text-center"><ShootoutDots match={m} compact /></span> : null}
            <LegNote match={m} all={allMatches} />
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function PlayerRows({
  players,
  onSelect,
  showTeam = true,
  showRelease = false,
}: {
  players: Player[];
  onSelect?: (slug: string) => void;
  showTeam?: boolean;
  showRelease?: boolean;
}) {
  const ratingOf = usePlayerRatings();
  const showRating = Number(useSeason().season) >= WEBS_FROM_SEASON;
  const sorted = [...players].sort(
    (a, b) =>
      Number(b.captain) - Number(a.captain) ||
      Number(b.viceCaptain) - Number(a.viceCaptain) ||
      a.name.localeCompare(b.name),
  );
  return (
    <div className="overflow-x-auto">
      <table className={cn("w-full text-sm", showTeam && "min-w-[520px]")}>
        <thead>
          <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
            <th scope="col" className="py-2 pl-4 pr-1.5 font-semibold sm:pr-4">
              Player
            </th>
            {showTeam && (
              <th scope="col" className="py-2 pl-4 pr-1.5 font-semibold sm:pr-4">
                Team
              </th>
            )}
            {showRelease && <th scope="col" className="px-1.5 py-2 text-right last:pr-3 sm:px-3 font-semibold" title="Release clause (market value + 10%)">Release</th>}
            {["G", "A", "G/A", "POTM", ...(showRating ? ["Web rating"] : [])].map((h) => (
              <th key={h} scope="col" className="px-1.5 py-2 text-right last:pr-3 sm:px-3 font-semibold">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {sorted.map((p) => (
            <tr key={p.slug} className="border-b border-border last:border-0 hover:bg-accent active:bg-accent/70">
              <td className="py-3 pl-4 pr-1.5 sm:pr-4">
                {onSelect ? (
                  <button
                    type="button"
                    onClick={() => onSelect(p.slug)}
                    className="inline-flex items-center gap-1 font-semibold hover:text-primary sm:gap-2"
                    aria-label={`Open profile for ${p.name}${p.captain ? ", captain" : p.viceCaptain ? ", vice captain" : ""}`}
                  >
                    {p.name}
                    {p.captain && (
                      <span className="num rounded bg-primary/15 px-1.5 py-0.5 text-[10px] font-bold text-primary">
                        C
                      </span>
                    )}
                    {!p.captain && p.viceCaptain && (
                      <span className="num rounded bg-primary/15 px-1.5 py-0.5 text-[10px] font-bold text-primary">
                        VC
                      </span>
                    )}
                    {p.loanFromSlug && (
                      <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-bold text-muted-foreground" title={`On loan from ${teamName(p.loanFromSlug)}`}>
                        LOAN
                      </span>
                    )}
                  </button>
                ) : (
                  <Link
                    to="/players/$playerSlug"
                    params={{ playerSlug: p.slug }}
                    className="inline-flex items-center gap-1 font-semibold hover:text-primary sm:gap-2"
                  >
                    {p.name}
                    {p.captain && (
                      <span className="num rounded bg-primary/15 px-1.5 py-0.5 text-[10px] font-bold text-primary">
                        C
                      </span>
                    )}
                    {!p.captain && p.viceCaptain && (
                      <span className="num rounded bg-primary/15 px-1.5 py-0.5 text-[10px] font-bold text-primary">
                        VC
                      </span>
                    )}
                    {p.loanFromSlug && (
                      <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-bold text-muted-foreground" title={`On loan from ${teamName(p.loanFromSlug)}`}>
                        LOAN
                      </span>
                    )}
                  </Link>
                )}
              </td>
              {showTeam && (
                <td className="px-4 py-3 text-muted-foreground">
                  <Link
                    to="/teams/$teamSlug/squad"
                    params={{ teamSlug: p.teamSlug }}
                    className="inline-flex hover:opacity-80"
                    aria-label={teamName(p.teamSlug)}
                  >
                    <TeamBadge slug={p.teamSlug} />
                  </Link>
                </td>
              )}
              {showRelease && <td className="num px-1.5 py-3 text-right last:pr-3 sm:px-3 text-muted-foreground">{releaseClause(p.marketValue) ?? "—"}</td>}
              <td className="num px-1.5 py-3 text-right last:pr-3 sm:px-3">{p.goals}</td>
              <td className="num px-1.5 py-3 text-right last:pr-3 sm:px-3">{p.assists}</td>
              <td className="num px-1.5 py-3 text-right last:pr-3 sm:px-3 font-bold">{p.goals + p.assists}</td>
              <td className="num px-1.5 py-3 text-right last:pr-3 sm:px-3">{p.potm}</td>
              {showRating && <td className="num px-1.5 py-3 text-right last:pr-3 sm:px-3 font-bold">{ratingOf(p.id) ?? "—"}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Leg: 1st leg score under an upcoming 2nd leg, aggregate under a completed one. */
function LegNote({ match, all }: { match: Match; all: Match[] }) {
  const { firstLeg, aggregate } = legInfo(match, all);
  if (!firstLeg) return null;
  const text = aggregate
    ? `Agg ${aggregate.home}–${aggregate.away}`
    : `1st leg: ${teamName(firstLeg.homeSlug)} ${firstLeg.homeGoals}–${firstLeg.awayGoals} ${teamName(firstLeg.awaySlug)}`;
  return <span className="num col-start-2 -mt-2 text-center text-[11px] font-semibold text-muted-foreground">{text}</span>;
}
