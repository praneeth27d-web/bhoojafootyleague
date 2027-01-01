import { useState } from "react";
import { AdminSaves } from "@/components/admin-saves";
import { Button } from "@/components/ui/button";
import type { TablesUpdate } from "@/integrations/supabase/types";
import { PENALTY_EVENT_LABELS, teamName, type Match } from "@/lib/league";
import { eventMinute, liveScore, liveSeconds, shootoutState } from "@/lib/live-match";
import { useLeague } from "@/lib/league-data";
import { databaseStore, type MatchStore } from "@/lib/match-store";
import { tieState } from "@/lib/season-outcomes";
import { LiveBadge, LiveClock, ShootoutDots, useNow } from "@/components/live-match";

type EventType = "yellow" | "red" | "second_yellow_red" | "earned" | "missed";
const EVENT_LABELS: Record<EventType, string> = { yellow: "Yellow card", red: "Red card", second_yellow_red: "Second yellow", earned: "Penalty earned", missed: "Penalty missed" };

const inputClass = "w-full rounded-md border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-primary";

/** The referee's controls. `store` decides where everything is saved: the database, or nowhere for a practice match. */
export function AdminLiveMatch({ match, refresh, store = databaseStore(match.id) }: { match: Match; refresh: () => Promise<void>; store?: MatchStore }) {
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [scorer, setScorer] = useState("");
  const [assist, setAssist] = useState("");
  const [ownGoal, setOwnGoal] = useState(false);
  const [penalty, setPenalty] = useState(false);
  const [eventPlayer, setEventPlayer] = useState("");
  const [otherPlayer, setOtherPlayer] = useState("");
  const [eventType, setEventType] = useState<EventType>("yellow");
  const live = match.status === "live";
  const now = useNow(live);
  const score = liveScore(match);
  const lineup = match.lineups;
  // A penalty can also say who gave it away, and a missed one who saved it. Both are optional.
  const eventSide = lineup.find((l) => l.playerId === eventPlayer)?.side;
  const other = eventType === "earned" ? { event: "conceded" as const, ask: "Who gave it away?" } : eventType === "missed" ? { event: "saved" as const, ask: "Who saved it?" } : null;
  const others = other && eventSide ? lineup.filter((l) => l.side !== eventSide) : [];
  const scorerEntry = lineup.find((l) => l.playerId === scorer);

  async function update(patch: TablesUpdate<"matches">, done: string) {
    if (saving) return;
    setSaving(true); setMessage(null);
    const { error } = await store.update(patch);
    setSaving(false);
    if (error) setMessage(error.message); else { await refresh(); setMessage(done); }
  }

  const nowIso = () => new Date().toISOString();
  const start = () => update({ status: "live", live_period: "first", period_started_at: nowIso(), extra_time_first: 0, extra_time_second: 0, home_goals: score.home, away_goals: score.away }, "Kick-off! Match is live.");
  const halfTime = () => update({ live_period: "half_time", period_started_at: null }, "Half time.");
  const secondHalf = () => update({ live_period: "second", period_started_at: nowIso() }, "Second half under way.");
  const p = match.livePeriod;
  const running = p === "first" || p === "second" || p === "et_first" || p === "et_second";
  const { allMatches } = useLeague("all");
  // In a two-legged tie the total over both legs decides, not this match on its own.
  const tie = tieState(match, score, allMatches);
  const level = tie.level;
  const shoot = shootoutState(match.shootout);
  const toExtraTime = () => update({ live_period: "et_break", period_started_at: null }, "Extra time next — 5 minutes each half.");
  const startExtraTime = () => update({ live_period: "et_first", period_started_at: nowIso(), extra_time_first: 0, extra_time_second: 0 }, "Extra time under way.");
  const etHalfTime = () => update({ live_period: "et_half_time", period_started_at: null }, "Extra time half time.");
  const etSecond = () => update({ live_period: "et_second", period_started_at: nowIso() }, "Extra time 2nd half under way.");
  const toPenalties = () => update({ live_period: "penalties", period_started_at: null, shootout: [] }, "Penalty shootout — 3 each, then sudden death.");
  const kick = (scored: boolean) => update({ shootout: [...(match.shootout ?? []), { side: shoot.next, scored }] }, `${teamName(shoot.next === "home" ? match.homeSlug : match.awaySlug)} ${scored ? "scored" : "missed"}.`);
  const undoKick = () => update({ shootout: (match.shootout ?? []).slice(0, -1) }, "Last penalty removed.");
  const addExtra = (n: number) => {
    const second = p === "second" || p === "et_second";
    const key = second ? "extra_time_second" : "extra_time_first";
    const cur = second ? match.extraTimeSecond : match.extraTimeFirst;
    return update({ [key]: Math.max(0, cur + n) }, "Extra time updated.");
  };
  const fullTime = () => {
    const pens = match.shootout?.length ? ` (${shoot.home}–${shoot.away} on penalties)` : "";
    const undecided = tie.level && !shoot.decided ? " The tie is still level, so nobody goes through yet." : "";
    const total = tie.total ? ` Total over both legs: ${tie.total.home}–${tie.total.away}.` : "";
    if (!window.confirm(`End the match at ${score.home}–${score.away}${pens}?${total}${undecided}`)) return;
    return update({ status: "completed", live_period: "full_time", period_started_at: null, home_goals: score.home, away_goals: score.away }, "Full time — the game is done.");
  };

  async function recordGoal() {
    if (!scorer || saving) return;
    setSaving(true); setMessage(null);
    const minute = eventMinute(match.livePeriod, liveSeconds(match.livePeriod, match.periodStartedAt, now));
    const { error } = await store.addGoal({ scorer_id: scorer, assist_id: ownGoal ? null : assist || null, minute, is_own_goal: ownGoal, is_penalty: ownGoal ? false : penalty });
    if (!error) {
      const after = liveScore({ ...match, goals: [...match.goals, { scorerId: scorer, isOwnGoal: ownGoal } as Match["goals"][number]] });
      await store.update({ home_goals: after.home, away_goals: after.away });
      const involved = [scorer, ownGoal ? "" : assist].filter(Boolean);
      await store.markPlayed(involved);
    }
    setSaving(false);
    if (error) setMessage(error.message);
    else { setScorer(""); setAssist(""); setOwnGoal(false); setPenalty(false); await refresh(); setMessage("Goal recorded."); }
  }

  async function undoLastGoal() {
    const last = [...match.goals].sort((a, b) => (b.recordedAt ?? "").localeCompare(a.recordedAt ?? "") || (b.minute ?? 0) - (a.minute ?? 0))[0];
    if (!last || !window.confirm(`Remove ${last.scorerName}'s goal?`)) return;
    setSaving(true);
    await store.removeGoal(last.id);
    const after = liveScore({ ...match, goals: match.goals.filter((g) => g.id !== last.id) });
    await store.update({ home_goals: after.home, away_goals: after.away });
    setSaving(false);
    await refresh();
  }

  async function recordEvent() {
    if (!eventPlayer || saving) return;
    setSaving(true); setMessage(null);
    const minute = eventMinute(match.livePeriod, liveSeconds(match.livePeriod, match.periodStartedAt, now));
    const isCard = eventType === "yellow" || eventType === "red" || eventType === "second_yellow_red";
    const { error } = isCard
      ? await store.addCard({ player_id: eventPlayer, card_type: eventType, minute })
      : await store.addPenaltyEvent({ player_id: eventPlayer, event_type: eventType, minute });
    const extra = !error && other && others.some((l) => l.playerId === otherPlayer) ? await store.addPenaltyEvent({ player_id: otherPlayer, event_type: other.event, minute }) : null;
    setSaving(false);
    if (error) setMessage(error.message);
    else {
      setEventPlayer(""); setOtherPlayer(""); await refresh();
      const done = `${EVENT_LABELS[eventType]} recorded at ${minute}'.`;
      setMessage(extra?.error ? `${done} Who ${other?.event === "saved" ? "saved it" : "gave it away"} wasn't saved: ${extra.error.message}` : done);
    }
  }


  async function undoLastEvent() {
    const all = [
      ...match.cards.map((c) => ({ table: "match_cards" as const, id: c.id, at: c.recordedAt ?? "", minute: c.minute ?? 0, text: `${c.playerName}'s card` })),
      ...match.penaltyEvents.map((p) => ({ table: "match_penalty_events" as const, id: p.id, at: p.recordedAt ?? "", minute: p.minute ?? 0, text: `${PENALTY_EVENT_LABELS[p.eventType].toLowerCase()} (${p.playerName})` })),
    ].sort((a, b) => b.at.localeCompare(a.at) || b.minute - a.minute);
    const last = all[0];
    if (!last || !window.confirm(`Remove ${last.text}?`)) return;
    setSaving(true);
    const { error } = await store.removeEvent(last.table, last.id);
    setSaving(false);
    if (error) setMessage(error.message); else { await refresh(); setMessage("Last event removed."); }
  }

  return (
    <div className="space-y-3 rounded-md border border-border bg-surface p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Live match (referee)</h3>
        {live && <LiveBadge />}
      </div>
      {match.status === "upcoming" && (
        <Button type="button" onClick={start} disabled={saving}>Start match (kick-off)</Button>
      )}
      {match.status === "completed" && <p className="text-sm text-muted-foreground">Full time — the game is done.</p>}
      {live && (
        <>
          <div className="flex items-center justify-center gap-4 rounded-md bg-surface-muted py-3 text-center">
            <span className="flex-1 text-sm font-semibold">{teamName(match.homeSlug)}</span>
            <span className="num text-3xl font-bold">{score.home}–{score.away}</span>
            <span className="flex-1 text-sm font-semibold">{teamName(match.awaySlug)}</span>
          </div>
          <p className="text-center text-lg font-bold"><LiveClock match={match} /></p>
          {tie.leg === 1 && <p className="text-center text-xs font-semibold text-muted-foreground">Leg 1 of 2 · a draw stands, with no extra time.</p>}
          {tie.total && <p className="num text-center text-sm font-semibold">Total over both legs: {tie.total.home}–{tie.total.away}</p>}
          {tie.waitingForFirstLeg && <p className="text-center text-xs font-semibold text-destructive">Leg 1 has no final result yet, so extra time can't be worked out.</p>}
          <div className="flex flex-wrap justify-center gap-2">
            {match.livePeriod === "first" && <Button type="button" variant="outline" onClick={halfTime} disabled={saving}>Call half time</Button>}
            {match.livePeriod === "half_time" && <Button type="button" onClick={secondHalf} disabled={saving}>Start 2nd half</Button>}
            {running && <>
              <Button type="button" variant="outline" onClick={() => addExtra(1)} disabled={saving}>+1' stoppage</Button>
              <Button type="button" variant="outline" onClick={() => addExtra(-1)} disabled={saving}>−1'</Button>
            </>}
            {p === "second" && level && <Button type="button" onClick={toExtraTime} disabled={saving}>Go to extra time</Button>}
            {p === "et_break" && <Button type="button" onClick={startExtraTime} disabled={saving}>Start extra time (5')</Button>}
            {p === "et_first" && <Button type="button" variant="outline" onClick={etHalfTime} disabled={saving}>Call extra time half time</Button>}
            {p === "et_half_time" && <Button type="button" onClick={etSecond} disabled={saving}>Start extra time 2nd half</Button>}
            {p === "et_second" && level && <Button type="button" onClick={toPenalties} disabled={saving}>Go to penalties</Button>}
            {(p === "second" || p === "et_second") && <Button type="button" variant="destructive" onClick={fullTime} disabled={saving}>Call full time</Button>}
            {p === "penalties" && <Button type="button" variant="destructive" onClick={fullTime} disabled={saving || !shoot.decided}>End shootout (full time)</Button>}
          </div>
          {p === "penalties" && (
            <div className="space-y-2 rounded-md border border-border p-3 text-center">
              <ShootoutDots match={match} />
              {shoot.decided ? (
                <p className="text-sm font-semibold">{teamName(shoot.winner === "home" ? match.homeSlug : match.awaySlug)} win on penalties.</p>
              ) : (
                <>
                  <p className="text-sm font-semibold">Next kick: {teamName(shoot.next === "home" ? match.homeSlug : match.awaySlug)}</p>
                  <div className="flex justify-center gap-2">
                    <Button type="button" onClick={() => kick(true)} disabled={saving} className="bg-[#11E376] text-black hover:bg-[#11E376]/80">Scored</Button>
                    <Button type="button" variant="destructive" onClick={() => kick(false)} disabled={saving}>Missed</Button>
                  </div>
                </>
              )}
              <Button type="button" size="sm" variant="outline" onClick={undoKick} disabled={saving || !match.shootout?.length}>Undo last penalty</Button>
            </div>
          )}
          {!running ? null : lineup.length === 0 ? (
            <p className="text-sm text-muted-foreground">Add the lineup below first — every lineup player appears as a tap button.</p>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2">
              {(["home", "away"] as const).map((side) => (
                <div key={side} className="space-y-1 sm:col-span-2">
                  <p className="text-xs font-semibold">{teamName(side === "home" ? match.homeSlug : match.awaySlug)} — tap scorer, then assist</p>
                  <div className="flex flex-wrap gap-1">
                    {lineup.filter((l) => l.side === side).map((l) => {
                      const isScorer = scorer === l.playerId;
                      const isAssist = assist === l.playerId;
                      return (
                        <Button key={l.id} type="button" size="sm" variant={isScorer ? "default" : isAssist ? "secondary" : "outline"}
                          onClick={() => {
                            if (isScorer) { setScorer(""); setAssist(""); }
                            else if (isAssist) setAssist("");
                            else if (!scorer || ownGoal || scorerEntry?.side !== side) { setScorer(l.playerId); setAssist(""); }
                            else setAssist(l.playerId);
                          }}>
                          {l.playerName}{isScorer ? " ⚽" : isAssist ? " 🅰" : ""}
                        </Button>
                      );
                    })}
                  </div>
                </div>
              ))}
              <label className="flex items-center gap-2 text-xs font-semibold"><input type="checkbox" checked={ownGoal} onChange={(e) => setOwnGoal(e.target.checked)} />Own goal (counts for the other team)</label>
              <label className="flex items-center gap-2 text-xs font-semibold"><input type="checkbox" checked={penalty} disabled={ownGoal} onChange={(e) => setPenalty(e.target.checked)} />Penalty</label>
              <Button type="button" onClick={recordGoal} disabled={!scorer || saving}>Record goal</Button>
              <Button type="button" variant="outline" onClick={undoLastGoal} disabled={saving || match.goals.length === 0}>Undo last goal</Button>
            </div>
          )}
          {running && lineup.length > 0 && (
            <AdminSaves match={match} refresh={refresh} store={store} live />
          )}
          {running && lineup.length > 0 && (
            <div className="space-y-2 border-t border-border pt-3">
              <h4 className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Cards & penalties</h4>
              <div className="flex flex-wrap gap-1">
                {(Object.keys(EVENT_LABELS) as EventType[]).map((t) => (
                  <Button key={t} type="button" size="sm" variant={eventType === t ? "default" : "outline"} onClick={() => { setEventType(t); setOtherPlayer(""); }}>{EVENT_LABELS[t]}</Button>
                ))}
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                {(["home", "away"] as const).map((side) => (
                  <div key={side} className="space-y-1">
                    <p className="text-xs font-semibold">{teamName(side === "home" ? match.homeSlug : match.awaySlug)}</p>
                    <div className="flex flex-wrap gap-1">
                      {lineup.filter((l) => l.side === side).map((l) => (
                        <Button key={l.id} type="button" size="sm" variant={eventPlayer === l.playerId ? "default" : "outline"} onClick={() => { setEventPlayer(l.playerId); setOtherPlayer(""); }}>{l.playerName}</Button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
              {other && others.length > 0 && (
                <div className="space-y-1 rounded-md bg-surface-muted p-3">
                  <p className="text-xs font-semibold">{other.ask} <span className="font-normal text-muted-foreground">Optional{other.event === "saved" && ", leave empty if it missed the goal"}</span></p>
                  <div className="flex flex-wrap gap-1">
                    {others.map((l) => (
                      <Button key={l.id} type="button" size="sm" variant={otherPlayer === l.playerId ? "default" : "outline"} aria-pressed={otherPlayer === l.playerId} onClick={() => setOtherPlayer(otherPlayer === l.playerId ? "" : l.playerId)}>
                        {l.playerName}{other.event === "saved" && l.role === "starter" && l.positionIndex === 0 ? " 🧤" : ""}
                      </Button>
                    ))}
                  </div>
                </div>
              )}
              <div className="grid gap-2 sm:grid-cols-2">
                <Button type="button" onClick={recordEvent} disabled={!eventPlayer || saving}>Record {EVENT_LABELS[eventType].toLowerCase()}</Button>
                <Button type="button" variant="outline" onClick={undoLastEvent} disabled={saving || match.cards.length + match.penaltyEvents.length === 0}>Undo last event</Button>
              </div>
            </div>
          )}
        </>
      )}
      {message && <p className="text-sm font-semibold text-primary">{message}</p>}
    </div>
  );
}
