import { useState } from "react";
import { Card } from "@/components/app-shell";
import { supabase } from "@/integrations/supabase/client";
import { picksForSeason, useAwardPicks, type PickedAward } from "@/lib/award-picks";
import type { Player } from "@/lib/league";

const selectClass = "w-full rounded-md border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-primary";

/** Admin picks the top 4 for Golden Glove and Golden Wall in the selected season. */
export function AwardPicksAdmin({ season, players }: { season: number; players: Player[] }) {
  const { picks, refetch } = useAwardPicks();
  const current = picksForSeason(picks, season);
  const [message, setMessage] = useState<string | null>(null);
  const sorted = [...players].sort((a, b) => a.name.localeCompare(b.name));

  async function setPick(award: PickedAward, rank: number, playerId: string) {
    setMessage(null);
    const del = await supabase.from("season_award_picks").delete().eq("season", season).eq("award", award).eq("rank", rank);
    const ins = playerId ? await supabase.from("season_award_picks").insert({ season, award, rank, player_id: playerId }) : { error: null };
    const error = del.error ?? ins.error;
    await refetch();
    setMessage(error ? error.message : "Saved.");
  }

  return (
    <Card title={`Award picks — Season ${season}`}>
      <div className="grid gap-4 px-4 py-4 sm:grid-cols-2">
        {(["glove", "wall"] as const).map((award) => (
          <div key={award} className="space-y-2">
            <h3 className="text-sm font-bold">{award === "glove" ? "Golden Glove" : "Golden Wall"}</h3>
            {[1, 2, 3, 4].map((rank) => {
              const value = picks.find((p) => p.season === season && p.award === award && p.rank === rank)?.player_id ?? "";
              return (
                <label key={rank} className="flex items-center gap-2 text-xs font-semibold">
                  <span className="w-6">#{rank}</span>
                  <select className={selectClass} value={value} onChange={(e) => void setPick(award, rank, e.target.value)}>
                    <option value="">Not picked</option>
                    {sorted.map((p) => (
                      <option key={p.id} value={p.id} disabled={p.id !== value && current[award].includes(p.id)}>{p.name}</option>
                    ))}
                  </select>
                </label>
              );
            })}
          </div>
        ))}
      </div>
      {message && <p role="status" className="px-4 pb-4 text-sm font-semibold text-primary">{message}</p>}
    </Card>
  );
}
