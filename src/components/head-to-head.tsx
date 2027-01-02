import { Link } from "@tanstack/react-router";
import { Card } from "@/components/app-shell";
import { ClubLink } from "@/components/profile-links";
import { TeamBadge } from "@/components/team-badge";
import { formatKickoff, formatShortDate } from "@/lib/league";
import { useClubs } from "@/lib/club-data";
import { useLeague } from "@/lib/league-data";
import { clubMeetings, meetingRecord, type Meeting } from "@/lib/head-to-head";
import { SQUAD_RULES_FROM_SEASON } from "@/lib/squad-membership";

function RecordPill({
  count,
  label,
  slug,
  pillClass,
}: {
  count: number;
  label: string;
  slug?: string;
  pillClass: string;
}) {
  const { teamName } = useClubs();
  return (
    <div className="flex min-w-16 flex-col items-center gap-1">
      <span className={`num rounded-full px-4 py-1.5 text-sm font-bold ${pillClass}`}>{count}</span>
      <span className="text-xs text-muted-foreground">{label}</span>
      {slug && (
        <ClubLink slug={slug} className="max-w-28 text-[11px] font-semibold text-muted-foreground"><span className="truncate">{teamName(slug)}</span></ClubLink>
      )}
    </div>
  );
}

/** Win/draw/win record and every meeting between two clubs. `everySeason` counts all seasons even when viewing an old one. */
export function HeadToHead({ match, everySeason = false }: { match: Meeting; everySeason?: boolean }) {
  const { teamName } = useClubs(match.season);
  const { allMatches } = useLeague("all");
  const allTime = everySeason || match.season >= SQUAD_RULES_FROM_SEASON;
  const meetings = clubMeetings(match, allMatches, allTime);
  const { homeWins, draws, awayWins } = meetingRecord(match, meetings);
  const total = homeWins + draws + awayWins;
  const pct = (n: number) => (total === 0 ? 0 : (n / total) * 100);

  return (
    <Card title="Head to head">
      <div className="px-4 py-4">
        {meetings.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            {allTime ? "These clubs have not met in the BFL yet." : "These clubs have not met this season yet."}
          </p>
        ) : (
          <>
            <div className="flex items-start justify-between gap-2">
              <RecordPill
                count={homeWins}
                label="Won"
                slug={match.homeSlug}
                pillClass="bg-foreground text-background"
              />
              <RecordPill count={draws} label="Drawn" pillClass="bg-muted-foreground/40 text-foreground" />
              <RecordPill
                count={awayWins}
                label="Won"
                slug={match.awaySlug}
                pillClass="bg-primary text-event-ink"
              />
            </div>
            <div
              role="img"
              aria-label={`${teamName(match.homeSlug)} ${homeWins} wins, ${draws} draws, ${teamName(match.awaySlug)} ${awayWins} wins`}
              className="mt-3 flex h-1.5 overflow-hidden rounded-full"
            >
              {homeWins > 0 && <span style={{ width: `${pct(homeWins)}%` }} className="bg-foreground" />}
              {draws > 0 && <span style={{ width: `${pct(draws)}%` }} className="bg-muted-foreground/40" />}
              {awayWins > 0 && <span style={{ width: `${pct(awayWins)}%` }} className="bg-primary" />}
            </div>

            <ul className="mt-4 divide-y divide-border border-t border-border text-sm">
              {meetings.map((m) => {
                const done = m.status === "completed" && m.homeGoals != null && m.awayGoals != null;
                return (
                  <li key={m.id}>
                    <Link
                      to="/matches/$matchId"
                      params={{ matchId: m.id }}
                      className="block py-3 transition-colors hover:bg-accent"
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
                        <span>{formatShortDate(m.date)}</span>
                        <span className="rounded-full bg-muted px-2 py-0.5 font-semibold">
                          {allTime ? `Season ${m.season} · ` : ""}{m.round ?? `Matchday ${m.matchday}`}
                        </span>
                      </div>
                      <div className="mt-1.5 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 font-semibold">
                        <TeamBadge slug={m.homeSlug} season={m.season} nameFirst className="min-w-0 justify-end" crestClassName="size-5" />
                        <span className="num">
                          {done ? `${m.homeGoals}–${m.awayGoals}` : `${formatKickoff(m.date).split(", ").pop()} IST`}
                        </span>
                        <TeamBadge slug={m.awaySlug} season={m.season} className="min-w-0" crestClassName="size-5" />
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </div>
    </Card>
  );
}
