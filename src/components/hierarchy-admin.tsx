import { useEffect, useState } from "react";
import { ArrowDown, ArrowUp, Save } from "lucide-react";
import { Card } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { hierarchyOrder, moveItem } from "@/lib/hierarchy";
import type { Player, Team } from "@/lib/league";

/** Lets the league admin arrange one club's players for the season; saving publishes it on the club's Hierarchy tab. */
export function HierarchyAdmin({ teams, squad, season, canSave, refresh }: { teams: Team[]; squad: (slug: string) => Player[]; season: number; canSave: boolean; refresh: () => Promise<void> }) {
  const [team, setTeam] = useState(teams[0]?.slug ?? "");
  const [order, setOrder] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null);

  const players = hierarchyOrder(squad(team));
  const saved = players.map((p) => p.id).join(",");
  // Start again from the saved order when the club, season or squad changes.
  useEffect(() => setOrder(saved ? saved.split(",") : []), [saved, team, season]);
  const byId = new Map(players.map((p) => [p.id, p]));
  const list = order.flatMap((id) => byId.get(id) ?? []);

  async function save() {
    if (saving || !canSave) return;
    setSaving(true); setMessage(null);
    try {
      for (const [index, player] of list.entries()) {
        // squad_order is newer than the generated database types.
        const { data, error } = await supabase.from("season_rosters").update({ squad_order: index + 1 } as never).eq("season", season).eq("player_id", player.id).select("id");
        if (error) throw new Error(error.message);
        if (!data || data.length === 0) throw new Error(`${player.name}'s place was not saved. Check that you are signed in as the league admin, then save again.`);
      }
      setMessage({ text: "Hierarchy published.", ok: true });
    } catch (err) {
      setMessage({ text: err instanceof Error ? err.message : "Unable to save the hierarchy.", ok: false });
    } finally {
      await refresh();
      setSaving(false);
    }
  }

  return (
    <Card title={`Hierarchy · Season ${season}`}>
      {!canSave ? (
        <p className="px-4 py-4 text-sm text-muted-foreground">Setting your own order needs a small database update that hasn't been made yet. Until then, club pages list the captain, vice captain, then players by market value.</p>
      ) : (
        <div className="space-y-3 px-4 py-4">
          <label className="block text-xs font-semibold text-muted-foreground">
            Club
            <select className="mt-1 w-full rounded-md border border-border bg-surface px-3 py-2 text-sm text-foreground" value={team} onChange={(e) => { setTeam(e.target.value); setMessage(null); }}>
              {teams.map((t) => <option key={t.slug} value={t.slug}>{t.name}</option>)}
            </select>
          </label>
          <ol className="divide-y divide-border rounded-md border border-border">
            {list.map((p, index) => (
              <li key={p.id} className="flex items-center gap-3 px-3 py-2 text-sm">
                <span className="num w-6 text-muted-foreground">{index + 1}</span>
                <span className="min-w-0 flex-1 truncate font-semibold">{p.name}</span>
                <Button type="button" size="icon" variant="outline" aria-label={`Move ${p.name} up`} disabled={saving || index === 0} onClick={() => setOrder(moveItem(order, index, -1))}><ArrowUp /></Button>
                <Button type="button" size="icon" variant="outline" aria-label={`Move ${p.name} down`} disabled={saving || index === list.length - 1} onClick={() => setOrder(moveItem(order, index, 1))}><ArrowDown /></Button>
              </li>
            ))}
            {list.length === 0 && <li className="px-3 py-4 text-sm text-muted-foreground">No players yet.</li>}
          </ol>
          <Button type="button" onClick={save} disabled={saving || list.length === 0}><Save />{saving ? "Saving…" : "Save hierarchy"}</Button>
          {message && <p role="status" className={`text-sm font-semibold ${message.ok ? "text-primary" : "text-destructive"}`}>{message.text}</p>}
        </div>
      )}
    </Card>
  );
}
