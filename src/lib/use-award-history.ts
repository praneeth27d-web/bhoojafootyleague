import { useMemo } from "react";
import { useLeague, useLeagueRaw } from "./league-data";
import { useSeasons } from "./seasons";
import { picksForSeason, useAwardPicks } from "./award-picks";
import { calculatePlayerStatistics } from "./player-statistics";
import { countAwards, finishedSeasons, seasonWinners, type AwardWin } from "./award-history";

/** Awards won in every finished season (Season 2 onward), shared by profiles and Player Stats. */
export function useAwardHistory() {
  const { players, matches } = useLeague("all");
  const raw = useLeagueRaw();
  const { seasons } = useSeasons();
  const { picks } = useAwardPicks();
  return useMemo(() => {
    const latest = Math.max(0, ...seasons.map((s) => s.number), ...matches.map((m) => m.season));
    const wins: AwardWin[] = [];
    for (const season of finishedSeasons(matches, latest)) {
      const statData = { ...raw, matches: raw.matches.filter((m) => m.season === season) };
      const seasonPlayers = players.map((p) => ({ ...p, ...calculatePlayerStatistics(p.id, statData) }));
      wins.push(...seasonWinners(season, seasonPlayers, matches.filter((m) => m.season === season), picksForSeason(picks, season)));
    }
    return { wins, counts: countAwards(wins) };
  }, [players, matches, raw, seasons, picks]);
}
