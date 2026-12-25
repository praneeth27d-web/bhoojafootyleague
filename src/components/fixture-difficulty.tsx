import { useMemo } from "react";
import { Link } from "@tanstack/react-router";
import { TeamCrest } from "@/components/team-badge";
import { useClubs } from "@/lib/club-data";
import { fixtureDifficulty, fixturesOutlook, type Difficulty, type Outlook } from "@/lib/fixture-difficulty";
import { formatShortDate } from "@/lib/league";
import { nextMatches } from "@/lib/next-match";
import { powerRankings, winShare } from "@/lib/power-rankings";
import { useRankingData } from "@/lib/use-power-rankings";
import { cn } from "@/lib/utils";

const MATCHES = 3;
const LEVELS: Record<Difficulty, { label: string; box: string; text: string }> = {
  easy: { label: "Easy", box: "border-pos-top/50 bg-pos-top/20 hover:bg-pos-top/30", text: "dark:text-pos-top" },
  medium: { label: "Medium", box: "border-pos-mid/50 bg-pos-mid/20 hover:bg-pos-mid/30", text: "dark:text-pos-mid" },
  hard: { label: "Hard", box: "border-pos-low/50 bg-pos-low/20 hover:bg-pos-low/30", text: "dark:text-pos-low" },
};
const OUTLOOKS: Record<Outlook, string> = { Manageable: "bg-pos-top", Moderate: "bg-pos-mid", Brutal: "bg-pos-low" };

/** The club's next three matches, green to red by how strong each opponent is compared with the club today. */
export function FixtureDifficulty({ teamSlug }: { teamSlug: string }) {
  const data = useRankingData();
  const { teamName } = useClubs();
  const fixtures = useMemo(() => {
    const next = nextMatches(data.matches.filter((m) => m.season === data.season), teamSlug, MATCHES);
    if (next.length === 0) return [];
    const { clubs } = powerRankings(data);
    const rating = (slug: string) => clubs.find((c) => c.slug === slug)?.rating;
    const own = rating(teamSlug);
    return next.flatMap((match) => {
      const opponent = match.homeSlug === teamSlug ? match.awaySlug : match.homeSlug;
      const theirs = rating(opponent);
      return own === undefined || theirs === undefined ? [] : [{ match, opponent, difficulty: fixtureDifficulty(winShare(own, theirs)) }];
    });
  }, [data, teamSlug]);

  const outlook = fixturesOutlook(fixtures.map((f) => f.difficulty));
  if (!outlook) return null;
  return (
    <section aria-label="Fixture difficulty" className="mb-5 border-b border-border pb-5">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold">Fixture difficulty</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">{fixtures.length === 1 ? "Next match" : `Next ${fixtures.length} matches`}</p>
        </div>
        <span className="flex items-center gap-2 text-sm font-bold"><span aria-hidden="true" className={cn("size-2.5 rounded-full", OUTLOOKS[outlook])} />{outlook}</span>
      </div>
      <ol className="grid grid-cols-3 gap-2 sm:gap-3">
        {fixtures.map(({ match, opponent, difficulty }) => {
          const level = LEVELS[difficulty];
          return (
            <li key={match.id} className="min-w-0">
              <Link to="/matches/$matchId" params={{ matchId: match.id }} aria-label={`${teamName(opponent)}, ${formatShortDate(match.date)}: ${level.label}`}
                className={cn("flex h-full flex-col items-center gap-2 rounded-md border px-2 py-3 text-center transition-colors", level.box)}>
                <TeamCrest slug={opponent} className="size-8" />
                <span className={cn("w-full text-balance text-xs font-bold leading-tight sm:text-sm", level.text)}>{teamName(opponent)}</span>
                <span className="mt-auto text-[11px] text-muted-foreground">{level.label} · {formatShortDate(match.date)}</span>
              </Link>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
