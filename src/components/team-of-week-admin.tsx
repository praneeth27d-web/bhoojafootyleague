import { useEffect, useState } from "react";
import { Save, Trash2 } from "lucide-react";
import { Card } from "@/components/app-shell";
import { PlayerOptions } from "@/components/player-options";
import { Button } from "@/components/ui/button";
import type { SupabaseClient } from "@supabase/supabase-js";
import { adminDb } from "@/lib/admin-db";
import { useClubs } from "@/lib/club-data";
import { FORMATIONS, positionNames } from "@/lib/lineup-slots";
import type { Player } from "@/lib/league";
import { useLeague, useLeagueRaw } from "@/lib/league-data";
import { SQUAD_RULES_FROM_SEASON } from "@/lib/squad-membership";
import { SEASON_TEAM, teamPicks, totwLabel, totwStats, totwWindows } from "@/lib/team-of-week";
import { useTeamOfWeek } from "@/lib/use-team-of-week";

const selectClass = "mt-1 w-full rounded-md border border-border bg-surface px-3 py-2 text-sm text-foreground outline-none focus:border-primary";
const labelClass = "block text-xs font-semibold text-muted-foreground";
const NOBODY = ["", "", "", "", ""];

/** The league admin picks five players for every two matchdays, and the Team of the Season. */
export function TeamOfWeekAdmin({ season, players }: { season: number; players: Player[] }) {
  const { allMatches } = useLeague("all");
  const raw = useLeagueRaw();
  const { teams } = useClubs(season);
  const { picks, available, loading, refetch } = useTeamOfWeek();
  const windows = totwWindows(allMatches, season);
  const [day, setDay] = useState(windows[0] ?? SEASON_TEAM);
  const [formation, setFormation] = useState("2-2");
  const [five, setFive] = useState<string[]>(NOBODY);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null);

  const saved = teamPicks(picks, season, day);
  const savedKey = saved.map((p) => `${p.slot}:${p.player_id}:${p.formation}`).join("|");
  useEffect(() => {
    setFive(NOBODY.map((_, slot) => saved.find((p) => p.slot === slot)?.player_id ?? ""));
    setFormation(saved[0]?.formation ?? "2-2");
  }, [savedKey, day, season]);

  if (season < SQUAD_RULES_FROM_SEASON) {
    return <Card title="Team of the Week"><p className="px-4 py-6 text-sm text-muted-foreground">Team of the Week starts from Season {SQUAD_RULES_FROM_SEASON}.</p></Card>;
  }

  const options = players
    .filter((p) => p.inSquad || five.includes(p.id))
    .map((player) => ({ ...player, stats: totwStats(player.id, raw, season, day) }))
    .sort((a, b) => b.stats.goals + b.stats.assists - (a.stats.goals + a.stats.assists) || a.name.localeCompare(b.name));
  const complete = five.every(Boolean);

  async function run(action: () => Promise<string>) {
    if (saving || !available) return;
    setSaving(true); setMessage(null);
    try { const text = await action(); await refetch(); setMessage({ text, ok: true }); }
    catch (err) { setMessage({ text: err instanceof Error ? err.message : "Unable to save this team.", ok: false }); }
    finally { setSaving(false); }
  }

  const save = () => run(async () => {
    const rows = five.map((player_id, slot) => ({ season, matchday: day, slot, player_id, formation }));
    const { data, error } = await (adminDb as unknown as SupabaseClient).from("team_of_week_picks").upsert(rows, { onConflict: "season,matchday,slot" }).select("slot");
    if (error) throw new Error(error.message);
    if (!data || data.length !== 5) throw new Error("The team was not saved. Check that you are signed in as the league admin.");
    return `${totwLabel(day)} published.`;
  });

  const remove = () => {
    if (!window.confirm(`Remove the saved team for ${totwLabel(day)}?`)) return;
    void run(async () => {
      const { error } = await (adminDb as unknown as SupabaseClient).from("team_of_week_picks").delete().eq("season", season).eq("matchday", day);
      if (error) throw new Error(error.message);
      return `${totwLabel(day)} removed.`;
    });
  };

  return (
    <Card title={`Team of the Week · Season ${season}`}>
      <div className="space-y-4 px-4 py-4">
        {!loading && !available && <p className="rounded-md border border-border bg-surface-muted px-3 py-2 text-sm text-muted-foreground">You can try this out, but saving needs a small database update that hasn't been made yet.</p>}
        <div className="grid gap-3 sm:grid-cols-2">
          <label className={labelClass}>Team
            <select className={selectClass} value={day} onChange={(e) => { setDay(Number(e.target.value)); setMessage(null); }}>
              {[...windows, SEASON_TEAM].map((d) => <option key={d} value={d}>{totwLabel(d)}{teamPicks(picks, season, d).length > 0 ? " ✓" : ""}</option>)}
            </select>
          </label>
          <label className={labelClass}>Formation
            <select className={selectClass} value={formation} onChange={(e) => setFormation(e.target.value)}>{FORMATIONS.map((f) => <option key={f}>{f}</option>)}</select>
          </label>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {positionNames(formation).map((position, slot) => (
            <label key={slot} className={labelClass}>{position}
              <select className={selectClass} value={five[slot] ?? ""} onChange={(e) => setFive(five.map((id, i) => (i === slot ? e.target.value : id)))}>
                <option value="">Choose player</option>
                <PlayerOptions
                  players={options}
                  clubs={teams}
                  keepOrder
                  label={(p) => `${p.name} · ${p.stats.goals} G, ${p.stats.assists} A`}
                  disabled={(p) => five.includes(p.id) && five[slot] !== p.id}
                />
              </select>
            </label>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">Goals and assists are from {day === SEASON_TEAM ? `all of Season ${season}` : `matchdays ${day} and ${day + 1}`}.</p>
        <div className="flex flex-wrap gap-2">
          <Button type="button" onClick={save} disabled={saving || !available || !complete}><Save />{saving ? "Saving…" : "Save team"}</Button>
          {saved.length > 0 && <Button type="button" variant="outline" onClick={remove} disabled={saving}><Trash2 />Remove team</Button>}
        </div>
        {message && <p role="status" className={`text-sm font-semibold ${message.ok ? "text-primary" : "text-destructive"}`}>{message.text}</p>}
      </div>
    </Card>
  );
}
