import { createFileRoute, useParams } from "@tanstack/react-router";
import { Card } from "@/components/app-shell";
import { StandingsTable } from "@/components/league-tables";
import { useSeason } from "@/components/season-context";
import { PositionLegend, Season1Knockouts, Season1Table } from "@/components/season1-views";
import { Button } from "@/components/ui/button";
import { useState } from "react";
import { QualificationLegend } from "@/components/qualification-legend";
import { FixtureDifficulty } from "@/components/fixture-difficulty";
import { TeamForm } from "@/components/team-form";
import { getTeam } from "@/lib/league";
import { ClubPowerRanking } from "@/components/club-rating";
import { BestLineup } from "@/components/best-lineup";
import { NEW_PAGES_FROM_SEASON } from "@/lib/squad-membership";

export const Route = createFileRoute("/teams/$teamSlug/table")({
  head: ({ params }) => {
    const name = getTeam(params.teamSlug)?.name ?? "Team";
    const title = `${name} Summary — Bhooja Football League`;
    const description = `${name}'s recent form, league standings, power ranking and best lineup in the Bhooja Football League.`;
    return { meta: [{ title }, { name: "description", content: description }, { property: "og:title", content: title }, { property: "og:description", content: description }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] };
  },
  component: TeamTable,
});

function TeamTable() {
  const { teamSlug } = useParams({ from: "/teams/$teamSlug" });
  const { season } = useSeason();
  const [compact, setCompact] = useState(true);
  const controls = <div className="mb-3 flex justify-end gap-2"><Button size="sm" variant={!compact ? "default" : "outline"} onClick={() => setCompact(false)}>Full</Button><Button size="sm" variant={compact ? "default" : "outline"} onClick={() => setCompact(true)}>Compact</Button></div>;

  if (season === "1") {
    return (
      <>
        <TeamForm teamSlug={teamSlug} />
        {controls}
        <Card title="Season 1 table">
          <Season1Table highlight={teamSlug} compact={compact} />
        </Card>
        <PositionLegend />
        <Season1Knockouts />
      </>
    );
  }

  return <><TeamForm teamSlug={teamSlug} />{Number(season) >= NEW_PAGES_FROM_SEASON && <FixtureDifficulty teamSlug={teamSlug} />}{controls}<Card title={compact ? "Compact table" : "Full table"}><StandingsTable highlight={teamSlug} compact={compact} /></Card><QualificationLegend />{Number(season) >= NEW_PAGES_FROM_SEASON && <><ClubPowerRanking key={`${teamSlug}-${season}`} teamSlug={teamSlug} /><BestLineup teamSlug={teamSlug} /></>}</>;
}
