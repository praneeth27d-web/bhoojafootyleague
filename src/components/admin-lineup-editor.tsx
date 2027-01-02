import { useState } from "react";
import { AdminConceded } from "@/components/admin-conceded";
import { AdminSaves } from "@/components/admin-saves";
import { PlayerOptions } from "@/components/player-options";
import { Button } from "@/components/ui/button";
import { adminDb } from "@/lib/admin-db";
import { useClubs } from "@/lib/club-data";
import { PENALTY_EVENT_LABELS, teamName, type Match, type MatchLineup, type MatchPenaltyEvent, type Player } from "@/lib/league";
import { FORMATIONS, placeStarters, planSlotChange, positionNames, type LineupWrite } from "@/lib/lineup-slots";
import { SQUAD_RULES_FROM_SEASON } from "@/lib/squad-membership";

const inputClass = "w-full rounded-md border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-primary";

type Side = "home" | "away";

/** One team's formation, five positions and substitutes. Every choice is saved straight away. */
function TeamLineup({ match, side, players, refresh }: { match: Match; side: Side; players: Player[]; refresh: () => Promise<void> }) {
  const { teams } = useClubs(match.season);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null);
  const slug = side === "home" ? match.homeSlug : match.awaySlug;
  const formation = side === "home" ? match.homeFormation : match.awayFormation;
  const keepGaps = match.season >= SQUAD_RULES_FROM_SEASON;
  const entries = match.lineups.filter((entry) => entry.side === side);
  const places = placeStarters(entries.filter((entry) => entry.role === "starter"), keepGaps);
  const substitutes = entries.filter((entry) => entry.role === "substitute").sort((a, b) => a.positionIndex - b.positionIndex);
  const otherSide = new Set(match.lineups.filter((entry) => entry.side !== side).map((entry) => entry.playerId));
  const byName = [...players].sort((a, b) => a.name.localeCompare(b.name));
  const own = byName.filter((p) => p.inSquad && p.teamSlug === slug);
  const others = byName.filter((p) => !own.includes(p));

  async function run(action: () => Promise<void>, done: string) {
    if (saving) return;
    setSaving(true); setMessage(null);
    try { await action(); setMessage({ text: done, ok: true }); }
    catch (err) { setMessage({ text: err instanceof Error ? err.message : "Unable to save the lineup.", ok: false }); }
    finally { await refresh(); setSaving(false); }
  }

  async function write(rows: LineupWrite[], removeIds: string[] = []) {
    if (rows.length > 0) {
      const { error } = await adminDb.from("match_lineups").upsert(rows.map((row) => ({ ...row, match_id: match.id, side })), { onConflict: "match_id,player_id,side" });
      if (error) throw new Error(error.message);
    }
    if (removeIds.length > 0) {
      const { error } = await adminDb.from("match_lineups").delete().in("id", removeIds);
      if (error) throw new Error(error.message);
    }
  }

  const isGuest = (playerId: string) => !own.some((p) => p.id === playerId);
  const choose = (slot: number, playerId: string) => run(async () => {
    const plan = planSlotChange(entries, slot, playerId || null, isGuest(playerId), keepGaps);
    await write(plan.upserts, plan.removeIds);
  }, "Lineup published.");
  const addSubstitute = (playerId: string) => run(() => write([{ player_id: playerId, role: "substitute", position_index: Math.max(-1, ...substitutes.map((s) => s.positionIndex)) + 1, played: true, is_replacement: isGuest(playerId) }]), "Substitute added.");
  const setFormation = (next: string) => run(async () => {
    const { error } = await adminDb.from("matches").update(side === "home" ? { home_formation: next } : { away_formation: next }).eq("id", match.id);
    if (error) throw new Error(error.message);
  }, "Formation published.");
  const flag = (entry: MatchLineup, patch: { played?: boolean; is_replacement?: boolean }) => run(async () => {
    const { error } = await adminDb.from("match_lineups").update(patch).eq("id", entry.id);
    if (error) throw new Error(error.message);
  }, "Lineup published.");

  const playerOptions = (skip: Set<string>) => <>
    <optgroup label={teamName(slug)}>{own.filter((p) => !skip.has(p.id)).map((p) => <option key={p.id} value={p.id}>{p.name}{p.position ? ` · ${p.position}` : ""}</option>)}</optgroup>
    <PlayerOptions players={others.filter((p) => !skip.has(p.id))} clubs={teams} groupLabel={(name) => `Replacements · ${name}`} />
  </>;
  const flags = (entry: MatchLineup) => <span className="mt-1 flex flex-wrap gap-3 text-xs text-muted-foreground">
    <label className="flex items-center gap-1.5"><input type="checkbox" checked={entry.played} disabled={saving} onChange={(e) => void flag(entry, { played: e.target.checked })} />Played</label>
    <label className="flex items-center gap-1.5"><input type="checkbox" checked={entry.isReplacement} disabled={saving} onChange={(e) => void flag(entry, { is_replacement: e.target.checked })} />Replacement</label>
  </span>;

  return <div className="space-y-3 rounded-md border border-border bg-surface p-3">
    <div className="flex items-center justify-between gap-3">
      <h4 className="text-sm font-bold">{teamName(slug)}</h4>
      <label className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">Formation
        <select className="rounded-md border border-border bg-surface px-2 py-1.5 text-sm text-foreground" value={formation} disabled={saving} onChange={(e) => void setFormation(e.target.value)}>
          {(FORMATIONS.includes(formation) ? FORMATIONS : [formation, ...FORMATIONS]).map((f) => <option key={f}>{f}</option>)}
        </select>
      </label>
    </div>
    {positionNames(formation).map((position, slot) => {
      const entry = places[slot] ?? null;
      return <div key={slot}>
        <label className="block text-xs font-semibold text-muted-foreground">{position}
          <select className={`mt-1 ${inputClass}`} value={entry?.playerId ?? ""} disabled={saving} onChange={(e) => void choose(slot, e.target.value)}>
            <option value="">Choose player</option>
            {playerOptions(otherSide)}
          </select>
        </label>
        {entry && flags(entry)}
      </div>;
    })}
    <div className="border-t border-border pt-3">
      <label className="block text-xs font-semibold text-muted-foreground">Add a substitute
        <select className={`mt-1 ${inputClass}`} value="" disabled={saving} onChange={(e) => { if (e.target.value) void addSubstitute(e.target.value); }}>
          <option value="">Choose player</option>
          {playerOptions(new Set([...otherSide, ...entries.map((entry) => entry.playerId)]))}
        </select>
      </label>
      <ul className="mt-2 divide-y divide-border">{substitutes.map((entry) => <li key={entry.id} className="flex items-center justify-between gap-2 py-2 text-sm">
        <span><b>{entry.playerName}</b>{flags(entry)}</span>
        <Button type="button" size="sm" variant="outline" disabled={saving} onClick={() => void run(() => write([], [entry.id]), "Substitute removed.")}>Remove</Button>
      </li>)}</ul>
    </div>
    {message && <p role="status" className={`text-sm font-semibold ${message.ok ? "text-primary" : "text-destructive"}`}>{message.text}</p>}
  </div>;
}

export function AdminLineupEditor({ match, players, refresh }: { match: Match; players: Player[]; refresh: () => Promise<void> }) {
  const { teams } = useClubs(match.season);
  const [eventPlayer, setEventPlayer] = useState("");
  const [eventKind, setEventKind] = useState<"yellow" | "red" | "second_yellow_red" | MatchPenaltyEvent["eventType"]>("yellow");
  const [minute, setMinute] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function addEvent() {
    if (!eventPlayer || saving) return;
    setSaving(true); setMessage(null);
    const row = { match_id: match.id, player_id: eventPlayer, minute: minute ? Number(minute) : null };
    const result = eventKind !== "yellow" && eventKind !== "red" && eventKind !== "second_yellow_red"
      ? await adminDb.from("match_penalty_events").insert({ ...row, event_type: eventKind })
      : await adminDb.from("match_cards").insert({ ...row, card_type: eventKind });
    setSaving(false);
    if (result.error) setMessage(result.error.message); else { setEventPlayer(""); setMinute(""); await refresh(); setMessage("Match event published."); }
  }

  async function removeEvent(table: "match_cards" | "match_penalty_events", id: string) {
    if (!window.confirm("Remove this match event?")) return;
    const { error } = await adminDb.from(table).delete().eq("id", id);
    if (error) setMessage(error.message); else await refresh();
  }

  return <div className="space-y-4 border-t border-border pt-4">
    <div>
      <h3 className="mb-2 text-xs font-bold uppercase text-muted-foreground">Lineup</h3>
      <div className="grid gap-4 lg:grid-cols-2">
        {(["home", "away"] as const).map((side) => <TeamLineup key={side} match={match} side={side} players={players} refresh={refresh} />)}
      </div>
    </div>
    <div>
      <h3 className="mb-2 text-xs font-bold uppercase text-muted-foreground">Cards & penalties</h3>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <select className={inputClass} value={eventPlayer} onChange={(e) => setEventPlayer(e.target.value)}><option value="">Player from any club</option><PlayerOptions players={players} clubs={teams} /></select>
        <select className={inputClass} value={eventKind} onChange={(e) => setEventKind(e.target.value as typeof eventKind)}><option value="yellow">Yellow card</option><option value="red">Straight red</option><option value="second_yellow_red">Second-yellow red</option><option value="earned">Penalty earned</option><option value="missed">Penalty missed</option><option value="saved">Penalty saved</option><option value="conceded">Penalty given away</option></select>
        <input className={inputClass} type="number" min={1} placeholder="Minute (optional)" value={minute} onChange={(e) => setMinute(e.target.value)} />
        <Button type="button" onClick={addEvent} disabled={!eventPlayer || saving}>Add event</Button>
      </div>
      <ul className="mt-3 divide-y divide-border">{match.cards.map((event) => <li key={event.id} className="flex justify-between py-2 text-sm"><span>{event.playerName} · {event.cardType.replaceAll("_", " ")}</span><Button size="sm" variant="outline" onClick={() => removeEvent("match_cards", event.id)}>Remove</Button></li>)}{match.penaltyEvents.map((event) => <li key={event.id} className="flex justify-between py-2 text-sm"><span>{event.playerName} · {PENALTY_EVENT_LABELS[event.eventType].toLowerCase()}</span><Button size="sm" variant="outline" onClick={() => removeEvent("match_penalty_events", event.id)}>Remove</Button></li>)}</ul>
    </div>
    {message && <p className="text-sm font-semibold text-primary">{message}</p>}
    {match.status !== "live" && <AdminSaves match={match} refresh={refresh} />}
    {match.status === "completed" && <AdminConceded match={match} refresh={refresh} />}
  </div>;
}