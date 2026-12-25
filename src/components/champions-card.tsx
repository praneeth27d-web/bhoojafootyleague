import { Link } from "@tanstack/react-router";
import { Trophy } from "lucide-react";
import { Card } from "@/components/app-shell";
import { ClubLink } from "@/components/profile-links";
import { ReplayResult } from "@/components/result-celebration";
import { TeamCrest } from "@/components/team-badge";
import { useClubs } from "@/lib/club-data";
import { useLeague } from "@/lib/league-data";
import { seasonChampions } from "@/lib/match-result";

const ordinal = (n: number) => `${n}${n === 1 ? "st" : n === 2 ? "nd" : n === 3 ? "rd" : "th"}`;

/** Top of Home once a season's Final has been won: the champions and their route to the title. */
export function ChampionsCard() {
  const { allMatches, season, loading } = useLeague();
  const { teams, teamName } = useClubs();
  if (loading) return null;
  const champions = seasonChampions(allMatches.filter((m) => m.season === season), teams);
  if (!champions) return null;
  return (
    <div className="mb-5">
      <Card>
        <div className="flex flex-col items-center gap-3 px-4 py-6 text-center">
          <span className="relative">
            <TeamCrest slug={champions.slug} className="size-20" />
            <Trophy aria-hidden="true" className="absolute -bottom-2 -right-4 size-9 rounded-full bg-surface p-1.5 text-[#D4AF37]" />
          </span>
          <div>
            <h2 className="text-xl font-extrabold"><ClubLink slug={champions.slug}>{teamName(champions.slug)}</ClubLink></h2>
            <p className="mt-0.5 text-sm font-semibold text-[#D4AF37]">Season {season} champions</p>
          </div>
          <ReplayResult match={champions.final} allMatches={allMatches} />
        </div>
        <div className="border-t border-border px-4 pb-2 pt-3">
          <h3 className="text-xs font-bold uppercase text-muted-foreground">Route to the title</h3>
          <ol className="mt-1 divide-y divide-border text-sm">
            <li className="flex items-center justify-between gap-3 py-2.5"><span>League</span><span className="font-semibold">{ordinal(champions.leaguePos)}, <span className="num">{champions.points}</span> points</span></li>
            {champions.route.map((step) => (
              <li key={step.id}>
                <Link to="/matches/$matchId" params={{ matchId: step.id }} className="flex items-center justify-between gap-3 py-2.5 transition-colors hover:text-primary">
                  <span>{step.label}</span>
                  <span className="flex min-w-0 items-center gap-2 font-semibold"><span className="num">{step.score}</span><span className="text-muted-foreground">v</span>{step.opponent && <><TeamCrest slug={step.opponent} className="size-5" /><span className="truncate">{teamName(step.opponent)}</span></>}</span>
                </Link>
              </li>
            ))}
          </ol>
        </div>
      </Card>
    </div>
  );
}
