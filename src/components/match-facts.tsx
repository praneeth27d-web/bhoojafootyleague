import { useMemo } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeftRight, Goal, Sparkles, Swords, TrendingDown, TrendingUp, type LucideIcon } from "lucide-react";
import { Card } from "@/components/app-shell";
import { ClubLink } from "@/components/profile-links";
import type { Match } from "@/lib/league";
import { useLeague, useLeagueRaw } from "@/lib/league-data";
import { matchFacts, type MatchFact } from "@/lib/match-facts";

const ICONS: Record<MatchFact["kind"], LucideIcon> = { debut: Sparkles, meetings: Swords, run: TrendingUp, "old-club": ArrowLeftRight, scorer: Goal, goals: Goal };

/** A few one-line facts at the top of a match preview. */
export function MatchFacts({ match, teamName }: { match: Match; teamName: (slug: string) => string }) {
  const { squad, allMatches } = useLeague();
  const { transfers, rosters } = useLeagueRaw();
  const facts = useMemo(
    () => matchFacts({ match, all: allMatches, home: squad(match.homeSlug), away: squad(match.awaySlug), transfers, rosters: rosters ?? [] }),
    [match, allMatches, squad, transfers, rosters],
  );
  if (facts.length === 0) return null;
  return (
    <Card title="Match facts">
      <ul className="divide-y divide-border">
        {facts.map((fact, index) => {
          const Icon = fact.kind === "run" && fact.parts.some((p) => typeof p === "string" && p.includes("lost")) ? TrendingDown : ICONS[fact.kind];
          return (
            <li key={index} className="flex items-center gap-3 px-4 py-3 text-sm">
              <Icon className="size-4 shrink-0 text-primary" aria-hidden="true" />
              <span className="min-w-0">
                {fact.parts.map((part, i) => typeof part === "string" ? part
                  : "club" in part ? <ClubLink key={i} slug={part.club} className="inline font-semibold">{teamName(part.club)}</ClubLink>
                  : <Link key={i} to="/players/$playerSlug" params={{ playerSlug: part.player.slug }} className="font-semibold transition-colors hover:text-primary">{part.player.name}</Link>)}
              </span>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
