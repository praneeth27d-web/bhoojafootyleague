import { LineupPitch } from "@/components/lineup-pitch";
import { formationCounts } from "@/lib/best-lineup";
import { useLeague, useLeagueRaw } from "@/lib/league-data";
import { teamPicks, totwStats, type TotwPick } from "@/lib/team-of-week";

/** One saved Team of the Week (or Season) on a pitch, with each player's numbers from its matchdays. */
export function TeamOfWeekPitch({ picks, season, matchday }: { picks: TotwPick[]; season: number; matchday: number }) {
  const { players } = useLeague();
  const { players: everyone } = useLeague("all");
  const raw = useLeagueRaw();
  const team = teamPicks(picks, season, matchday);
  const inSlot = (slot: number) => {
    const id = team.find((p) => p.slot === slot)?.player_id;
    return players.find((p) => p.id === id) ?? everyone.find((p) => p.id === id) ?? null;
  };
  let next = 1;
  const rows = formationCounts(team[0]?.formation ?? "2-2").map((n) => Array.from({ length: n }, () => inSlot(next++)));
  return <LineupPitch goalkeeper={inSlot(0)} rows={rows} stats={(player) => totwStats(player.id, raw, season, matchday)} showClub />;
}
