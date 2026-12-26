import { createFileRoute } from "@tanstack/react-router";
import { AppShell, Card } from "@/components/app-shell";
import { StandingsTable } from "@/components/league-tables";
import { PlayoffBracket } from "@/components/playoff-bracket";
import { PlayoffChances } from "@/components/playoff-chances";
import { ChampionsCard } from "@/components/champions-card";
import { HomeSections } from "@/components/home-sections";
import { LiveResults } from "@/components/result-celebration";
import { useLeague } from "@/lib/league-data";
import { NEW_PAGES_FROM_SEASON, SQUAD_RULES_FROM_SEASON } from "@/lib/squad-membership";
import { useSeason } from "@/components/season-context";
import { PositionLegend, Season1Knockouts, Season1Table } from "@/components/season1-views";
import { Button } from "@/components/ui/button";
import { useState } from "react";
import { QualificationLegend } from "@/components/qualification-legend";

export const Route = createFileRoute("/table")({
  head: () => ({
    meta: [
      { title: "Home — Bhooja Football League" },
      {
        name: "description",
        content:
          "BFL standings, upcoming fixtures, results, latest transfers, top players and Team of the Week.",
      },
      { property: "og:title", content: "Bhooja Football League" },
      { property: "og:description", content: "Live BFL standings, fixtures, results, transfers and top players." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: TablePage,
});

function TablePage() {
  const { season, ready } = useSeason();
  const { allMatches } = useLeague("all");
  const [compact, setCompact] = useState(true);
  const [view, setView] = useState<"table" | "bracket" | "chances">("table");

  const tableControls = (
    <div className="mb-3 flex justify-end gap-2">
      <Button size="sm" variant={!compact ? "default" : "outline"} onClick={() => setCompact(false)}>Full</Button>
      <Button size="sm" variant={compact ? "default" : "outline"} onClick={() => setCompact(true)}>Compact</Button>
    </div>
  );

  if (season === "1") {
    return (
      <AppShell title="League Table">
        {tableControls}
        <Card>
          <Season1Table compact={compact} />
        </Card>
        <PositionLegend />
        <Season1Knockouts />
      </AppShell>
    );
  }

  // Until the season is known, use the newest layout so the old title never flashes.
  const home = !ready || Number(season) >= NEW_PAGES_FROM_SEASON;
  return (
    <AppShell title={home ? "Home" : "League Table"}>
      {home && <><LiveResults matches={allMatches} allMatches={allMatches} /><ChampionsCard /></>}
      {home && (
        <div role="group" aria-label="Choose a view" className="mb-3 flex gap-2">
          <Button size="sm" variant={view === "table" ? "default" : "outline"} aria-pressed={view === "table"} onClick={() => setView("table")}>League table</Button>
          <Button size="sm" variant={view === "bracket" ? "default" : "outline"} aria-pressed={view === "bracket"} onClick={() => setView("bracket")}>Playoff bracket</Button>
          {(!ready || Number(season) >= SQUAD_RULES_FROM_SEASON) && <Button size="sm" variant={view === "chances" ? "default" : "outline"} aria-pressed={view === "chances"} onClick={() => setView("chances")}>Chances</Button>}
        </div>
      )}
      {home && view === "bracket" ? <PlayoffBracket /> : home && view === "chances" && Number(season) >= SQUAD_RULES_FROM_SEASON ? <PlayoffChances /> : <>
      {tableControls}
      <Card {...(home ? { title: "League table" } : {})}>
        <StandingsTable compact={compact} />
      </Card>
      <QualificationLegend />
      </>}
      {home && <HomeSections />}
    </AppShell>
  );
}
