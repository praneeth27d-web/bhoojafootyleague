import { useState } from "react";
import { Card } from "@/components/app-shell";
import { DeletePlayer } from "@/components/delete-player";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import type { Player, Team } from "@/lib/league";

function UnassignedRow({ player, teams, season, refresh, onDeleted }: { player: Player; teams: Team[]; season: number; refresh: () => Promise<void>; onDeleted: (name: string) => Promise<void> }) {
  const [team, setTeam] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function add() {
    if (saving || !team) return;
    setSaving(true); setError(null);
    const { error: err } = await supabase.from("season_rosters").insert({ season, player_id: player.id, team_slug: team, market_value: player.marketValue });
    setSaving(false);
    if (err) setError(err.message);
    else await refresh();
  }

  return (
    <li className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
      <span className="font-semibold">{player.name}</span>
      <span className="flex flex-wrap items-center gap-2">
        <select aria-label={`Club for ${player.name}`} className="rounded-md border border-border bg-surface px-2 py-1.5 text-sm" value={team} onChange={(e) => setTeam(e.target.value)}>
          <option value="">Choose club</option>
          {teams.map((t) => <option key={t.slug} value={t.slug}>{t.name}</option>)}
        </select>
        <Button type="button" size="sm" onClick={add} disabled={saving || !team}>{saving ? "Adding…" : `Add to Season ${season}`}</Button>
      </span>
      <DeletePlayer player={player} onDeleted={onDeleted} />
      {error && <p role="alert" className="w-full text-sm font-semibold text-destructive">{error}</p>}
    </li>
  );
}

/** Players who exist in the league but have no club in this season. */
export function UnassignedPlayers({ players, teams, season, refresh, onDeleted }: { players: Player[]; teams: Team[]; season: number; refresh: () => Promise<void>; onDeleted: (name: string) => Promise<void> }) {
  if (players.length === 0) return null;
  return (
    <Card title={`Not in a Season ${season} squad (${players.length})`}>
      <ul className="divide-y divide-border">
        {players.map((p) => <UnassignedRow key={p.id} player={p} teams={teams} season={season} refresh={refresh} onDeleted={onDeleted} />)}
      </ul>
    </Card>
  );
}
