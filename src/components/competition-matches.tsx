import { useState } from "react";
import { MatchRows } from "@/components/league-tables";
import { Button } from "@/components/ui/button";
import type { Match } from "@/lib/league";
import { competitionOf, type Competition } from "@/lib/match-fixtures";

const options: { value: Competition | undefined; label: string }[] = [
  { value: undefined, label: "All" },
  { value: "league", label: "League" },
  { value: "playoffs", label: "Playoffs" },
];

/** A club's matches with League and Playoffs buttons, shown once the list has both kinds. */
export function CompetitionMatches({ matches, resultTeamSlug }: { matches: Match[]; resultTeamSlug?: string }) {
  const [chosen, setChosen] = useState<Competition>();
  const both = new Set(matches.map(competitionOf)).size > 1;
  const shown = both && chosen ? matches.filter((m) => competitionOf(m) === chosen) : matches;
  return (
    <>
      {both && (
        <div className="flex flex-wrap gap-2 border-b border-border px-4 py-3" role="group" aria-label="Competition">
          {options.map(({ value, label }) => (
            <Button key={label} type="button" size="sm" variant={value === chosen ? "default" : "outline"} aria-pressed={value === chosen} onClick={() => setChosen(value)}>
              {label}
            </Button>
          ))}
        </div>
      )}
      <MatchRows matches={shown} {...(resultTeamSlug ? { resultTeamSlug } : {})} />
    </>
  );
}
