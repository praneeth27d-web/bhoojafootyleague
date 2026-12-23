import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { AppShell, Card } from "@/components/app-shell";
import { LineupPitch } from "@/components/lineup-pitch";
import { Button } from "@/components/ui/button";
import { formationCounts } from "@/lib/best-lineup";
import { useLeague, useLeagueRaw } from "@/lib/league-data";
import { SQUAD_RULES_FROM_SEASON } from "@/lib/squad-membership";
import { SEASON_TEAM, teamPicks, totwLabel, totwStats, totwWindows } from "@/lib/team-of-week";
import { useTeamOfWeek } from "@/lib/use-team-of-week";

export const Route = createFileRoute("/team-of-the-week")({
  head: () => ({
    meta: [
      { title: "Team of the Week — Bhooja Football League" },
      { name: "description", content: "The BFL Team of the Week for every two matchdays, and the Team of the Season." },
      { property: "og:title", content: "BFL Team of the Week" },
      { property: "og:description", content: "The best five from every two matchdays, with their goals and assists." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: TeamOfTheWeek,
});

function TeamOfTheWeek() {
  const { season } = useLeague();
  return (
    <AppShell title="Team of the Week">
      {season < SQUAD_RULES_FROM_SEASON
        ? <Card><p className="px-4 py-10 text-center text-sm text-muted-foreground">Team of the Week starts from Season {SQUAD_RULES_FROM_SEASON}.</p></Card>
        : <Teams key={season} />}
    </AppShell>
  );
}

function Teams() {
  const { players, allMatches, season } = useLeague();
  const { players: everyone } = useLeague("all");
  const raw = useLeagueRaw();
  const { picks, loading } = useTeamOfWeek();
  const [chosen, setChosen] = useState<number | null>(null);
  const options = [...totwWindows(allMatches, season), SEASON_TEAM];
  const published = options.filter((day) => teamPicks(picks, season, day).length > 0);
  // Open on the newest team; the Team of the Season comes last, so it takes over once it is picked.
  const current = chosen ?? published.at(-1) ?? options[0] ?? SEASON_TEAM;
  const team = teamPicks(picks, season, current);
  const inSlot = (slot: number) => {
    const id = team.find((p) => p.slot === slot)?.player_id;
    return players.find((p) => p.id === id) ?? everyone.find((p) => p.id === id) ?? null;
  };
  const formation = team[0]?.formation ?? "2-2";
  let next = 1;
  const rows = formationCounts(formation).map((n) => Array.from({ length: n }, () => inSlot(next++)));

  return (
    <div className="max-w-2xl space-y-5">
      <div role="group" aria-label="Choose a team" className="flex flex-wrap gap-2">
        {options.map((day) => (
          <Button key={day} type="button" size="sm" variant={day === current ? "default" : "outline"} aria-pressed={day === current} onClick={() => setChosen(day)}>
            {day === SEASON_TEAM ? "Season" : `MD ${day} & ${day + 1}`}
          </Button>
        ))}
      </div>
      <Card title={totwLabel(current)} {...(team.length > 0 ? { action: <span className="num text-xs font-semibold text-muted-foreground">{formation}</span> } : {})}>
        <div className="px-4 py-4">
          {team.length > 0
            ? <LineupPitch goalkeeper={inSlot(0)} rows={rows} stats={(player) => totwStats(player.id, raw, season, current)} showClub />
            : <p className="py-6 text-center text-sm text-muted-foreground">{loading ? "Loading…" : "This team hasn't been picked yet."}</p>}
        </div>
      </Card>
    </div>
  );
}
