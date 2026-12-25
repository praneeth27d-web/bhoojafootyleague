import { createFileRoute } from "@tanstack/react-router";
import { AppShell, Card } from "@/components/app-shell";
import { MatchSwiper } from "@/components/match-swiper";
import { MatchView } from "@/components/match-view";
import { teamName } from "@/lib/league";
import { useLeague } from "@/lib/league-data";
import { legNumber } from "@/lib/season-outcomes";

export const Route = createFileRoute("/matches/$matchId")({
  head: () => ({
    meta: [
      { title: "Match — Bhooja Football League" },
      {
        name: "description",
        content: "Score, five-a-side lineups, match events and player of the match for this BFL fixture.",
      },
      { property: "og:title", content: "BFL Match" },
      {
        property: "og:description",
        content: "Score, lineups and every match event.",
      },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: MatchDetail,
});

function MatchDetail() {
  const { matchId } = Route.useParams();
  const { getMatch, loading } = useLeague();
  const { allMatches } = useLeague("all");
  const m = getMatch(matchId);

  if (!m) {
    return (
      <AppShell title="Match" back>
        <Card>
          <p className="px-4 py-10 text-center text-sm text-muted-foreground">
            {loading ? "Loading match…" : "This match could not be found."}
          </p>
        </Card>
      </AppShell>
    );
  }

  const live = m.status === "live";
  const legNo = legNumber(m, allMatches);
  const completed = m.status === "completed" || live;

  return (
    <AppShell
      title={`${teamName(m.homeSlug)} vs ${teamName(m.awaySlug)}`}
      subtitle={m.round ? `Season ${m.season} · ${m.round}${legNo ? ` · Leg ${legNo}` : ""}` : `Season ${m.season} · Matchday ${m.matchday}`}

      badge={live ? "Live" : completed ? "Full time" : "Upcoming"}
      back
    >
      <MatchSwiper match={m} allMatches={allMatches}><MatchView key={m.id} match={m} allMatches={allMatches} /></MatchSwiper>
    </AppShell>
  );
}
