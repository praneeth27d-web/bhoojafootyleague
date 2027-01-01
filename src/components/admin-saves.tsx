import { useState } from "react";
import { Button } from "@/components/ui/button";
import { SaveIcon } from "@/components/save-icon";
import { teamName, type Match } from "@/lib/league";
import { eventMinute, liveSeconds } from "@/lib/live-match";
import { databaseStore, type MatchStore } from "@/lib/match-store";

/** Shared live and completed-match entry; practice supplies its memory-only store. */
export function AdminSaves({ match, refresh, store = databaseStore(match.id), live = false }: { match: Match; refresh: () => Promise<void>; store?: MatchStore; live?: boolean }) {
  const [player, setPlayer] = useState("");
  const [minute, setMinute] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  if (match.season < 3) return null;
  async function record() {
    if (saving || !match.lineups.some((l) => l.playerId === player)) return;
    const time = live ? eventMinute(match.livePeriod, liveSeconds(match.livePeriod, match.periodStartedAt, Date.now())) : minute ? Number(minute) : null;
    if (time !== null && (!Number.isInteger(time) || time < 1)) { setMessage("Enter a positive whole-number minute."); return; }
    setSaving(true); setMessage("");
    try {
      const { error } = await store.addSave({ player_id: player, minute: time });
      if (error) setMessage(error.message);
      else { await refresh(); setMessage(`Save recorded${time === null ? "" : ` at ${time}′`}.`); }
    } finally { setSaving(false); }
  }
  async function remove(id: string) {
    if (saving) return;
    setSaving(true); setMessage("");
    try {
      const { error } = await store.removeSave(id);
      if (error) setMessage(error.message);
      else { await refresh(); setMessage("Save removed."); }
    } finally { setSaving(false); }
  }
  return <section aria-label="Goalkeeper saves" className="space-y-2 border-t border-border pt-3">
    <h4 className="flex items-center gap-2 text-xs font-bold uppercase text-muted-foreground"><SaveIcon />Goalkeeper saves</h4>
    {(["home", "away"] as const).map((side) => <div key={side} className="space-y-1">
      <p className="text-xs font-semibold">{teamName(side === "home" ? match.homeSlug : match.awaySlug)}</p>
      <div className="flex flex-wrap gap-1">{match.lineups.filter((l) => l.side === side).map((l) => <Button key={l.id} size="sm" type="button" disabled={saving} aria-pressed={player === l.playerId} variant={player === l.playerId ? "default" : "outline"} onClick={() => setPlayer(l.playerId)}>{l.playerName} · {l.saves ?? "—"}</Button>)}</div>
    </div>)}
    {!live && <label className="block text-xs font-semibold">Save minute (optional)<input className="mt-1 w-full rounded-md border border-border bg-surface px-3 py-2 text-sm" type="number" min={1} step={1} value={minute} onChange={(e) => setMinute(e.target.value)} /></label>}
    <Button type="button" disabled={saving || !player} onClick={record}>Record save</Button>
    <ul className="divide-y divide-border">{(match.saveEvents ?? []).map((e) => <li key={e.id} className="flex items-center justify-between gap-2 py-2 text-sm"><span>{e.playerName} · {e.minute === null ? "Time not recorded" : `${e.minute}′`}</span><Button type="button" size="sm" variant="outline" disabled={saving} aria-label={`Remove save by ${e.playerName}${e.minute === null ? "" : ` at ${e.minute} minutes`}`} onClick={() => remove(e.id)}>Remove save</Button></li>)}</ul>
    {message && <p role="status" className="text-sm font-semibold">{message}</p>}
  </section>;
}