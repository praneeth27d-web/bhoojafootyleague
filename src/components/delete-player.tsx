import { useState } from "react";
import { Button } from "@/components/ui/button";
import { adminDb } from "@/lib/admin-db";
import { supabase } from "@/integrations/supabase/client";
import { confirmsName, describePlayerRecords, type PlayerRecords } from "@/lib/player-delete";

const countOnly = { count: "exact", head: true } as const;

/** Counts a player's records. Throws if any count fails, so the warning can never be incomplete. */
async function readPlayerRecords(id: string): Promise<PlayerRecords> {
  const results = await Promise.all([
    supabase.from("match_goals").select("id", countOnly).eq("scorer_id", id),
    supabase.from("match_goals").select("id", countOnly).eq("scorer_id", id).not("assist_id", "is", null),
    supabase.from("match_goals").select("id", countOnly).eq("assist_id", id),
    supabase.from("match_lineups").select("id", countOnly).eq("player_id", id),
    supabase.from("match_cards").select("id", countOnly).eq("player_id", id),
    supabase.from("match_penalty_events").select("id", countOnly).eq("player_id", id),
    supabase.from("matches").select("id", countOnly).eq("potm_player_id", id),
    supabase.from("season_award_picks").select("id", countOnly).eq("player_id", id),
    supabase.from("transfers").select("id", countOnly).eq("player_id", id),
    supabase.from("transfers").select("id", countOnly).eq("swap_player_id", id),
    supabase.from("match_saves").select("id", countOnly).eq("player_id", id),
  ]);
  const at = (index: number) => {
    const result = results[index];
    if (!result || result.error || result.count === null) throw new Error("Could not check this player's records, so nothing was deleted. Try again.");
    return result.count;
  };
  return { goals: at(0), goalsWithAssist: at(1), assists: at(2), matches: at(3), cards: at(4), penaltyEvents: at(5), playerOfTheMatch: at(6), awardPicks: at(7), transfers: at(8), usedInSwaps: at(9), saves: at(10) };
}

export function DeletePlayer({ player, onDeleted }: { player: { id: string; name: string }; onDeleted: (name: string) => Promise<void> }) {
  const [records, setRecords] = useState<PlayerRecords | null>(null);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function close() {
    setRecords(null); setTyped(""); setError(null);
  }

  async function open() {
    if (busy) return;
    setBusy(true); setError(null);
    try { setRecords(await readPlayerRecords(player.id)); }
    catch (err) { setError(err instanceof Error ? err.message : "Could not check this player's records."); }
    finally { setBusy(false); }
  }

  async function remove() {
    if (busy || !records || records.usedInSwaps > 0 || !confirmsName(typed, player.name)) return;
    setBusy(true); setError(null);
    try {
      const { data, error: err } = await adminDb.from("players").delete().eq("id", player.id).select("id");
      if (err) throw new Error(err.message);
      if (!data || data.length === 0) throw new Error("Nothing was deleted. Check that you are signed in as the league admin.");
      await onDeleted(player.name);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete this player.");
    } finally { setBusy(false); }
  }

  const changes = records ? describePlayerRecords(records) : [];
  return (
    <>
      {!records && (
        <Button type="button" size="sm" variant="outline" className="border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive" onClick={open} disabled={busy}>
          {busy ? "Checking…" : "Delete permanently"}
        </Button>
      )}
      {records && (
        <div role="alertdialog" aria-label={`Delete ${player.name} permanently`} className="w-full space-y-3 rounded-md border border-destructive/40 bg-destructive/5 p-3 text-left">
          <p className="text-sm font-bold text-destructive">Delete {player.name} permanently?</p>
          {records.usedInSwaps > 0 ? (
            <p className="text-sm">{player.name} was exchanged in {records.usedInSwaps === 1 ? "a swap deal" : `${records.usedInSwaps} swap deals`} for another player, so they can't be deleted while that transfer record exists. Use "Remove from season" instead.</p>
          ) : (
            <>
              <p className="text-sm">This removes them from every season. You can only undo it until you close or refresh this page.</p>
              {changes.length > 0 ? (
                <ul className="list-disc space-y-1 pl-5 text-sm">{changes.map((line) => <li key={line}>{line}</li>)}</ul>
              ) : (
                <p className="text-sm text-muted-foreground">They have no matches, goals, awards or transfers saved.</p>
              )}
              <label className="block text-xs font-semibold text-muted-foreground">
                Type {player.name} to confirm
                <input className="mt-1 w-full rounded-md border border-border bg-surface px-3 py-2 text-sm text-foreground outline-none focus:border-destructive" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" />
              </label>
            </>
          )}
          <div className="flex flex-wrap gap-2">
            {records.usedInSwaps === 0 && (
              <Button type="button" size="sm" variant="destructive" onClick={remove} disabled={busy || !confirmsName(typed, player.name)}>{busy ? "Deleting…" : "Delete permanently"}</Button>
            )}
            <Button type="button" size="sm" variant="outline" onClick={close} disabled={busy}>Cancel</Button>
          </div>
        </div>
      )}
      {error && <p role="alert" className="w-full text-sm font-semibold text-destructive">{error}</p>}
    </>
  );
}
