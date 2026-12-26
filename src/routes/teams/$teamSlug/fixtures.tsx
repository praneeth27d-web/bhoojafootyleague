import { createFileRoute, useParams } from "@tanstack/react-router";
import { Card } from "@/components/app-shell";
import { CompetitionMatches } from "@/components/competition-matches";
import { useLeague } from "@/lib/league-data";
import { filterFixtures } from "@/lib/match-fixtures";
import { getTeam } from "@/lib/league";

export const Route = createFileRoute("/teams/$teamSlug/fixtures")({
  head: ({ params }) => {
    const name = getTeam(params.teamSlug)?.name ?? "Team";
    const title = `${name} Fixtures — Bhooja Football League`;
    const description = `${name}'s upcoming league and knockout fixtures in the Bhooja Football League.`;
    return { meta: [{ title }, { name: "description", content: description }, { property: "og:title", content: title }, { property: "og:description", content: description }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] };
  },
  component: TeamFixtures,
});

function TeamFixtures() {
  const { teamSlug } = useParams({ from: "/teams/$teamSlug" });
  const { matches, knockouts } = useLeague();
  const fixtures = filterFixtures([...matches, ...knockouts], { team: teamSlug, status: "upcoming" });
  return (
    <Card title="Upcoming fixtures">
      <CompetitionMatches matches={fixtures} />
    </Card>
  );
}
