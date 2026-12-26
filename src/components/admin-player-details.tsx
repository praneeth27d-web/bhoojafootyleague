import { useState } from "react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import type { Player } from "@/lib/league";
import { useLeagueRaw } from "@/lib/league-data";
import { offencesIn, offencesToStore } from "@/lib/season-discipline";
import { marketValueStore } from "@/lib/squad-membership";

const inputClass = "mt-1 w-full rounded-md border border-border bg-surface px-3 py-2 text-sm text-foreground";

const whole = (text: string) => Math.max(0, Math.floor(Number(text) || 0));

/** Market value belongs to the season being edited. Every other detail is shared by all seasons. */
export function AdminPlayerDetails({ player, season, refresh }: { player: Player; season: number; refresh: () => Promise<void> }) {
  const { rosters, players } = useLeagueRaw();
  const store = marketValueStore(rosters ?? [], player.id, season);
  // Warnings and bans belong to the season being edited, like the market value.
  const stored = players.find((p) => p.id === player.id);
  // Season 2's are settled in code, so saving them from here would count them twice.
  const locked = store.past || season < 3;
  const offences = stored ? offencesIn(stored, season) : { warnings: player.warnings, matchesBanned: player.matchesBanned };
  const [name, setName] = useState(player.name);
  const [position, setPosition] = useState(player.position ?? "");
  const [marketValue, setMarketValue] = useState((store.past ? store.value : player.marketValue) ?? "");
  const [foot, setFoot] = useState(player.preferredFoot ?? "");
  const [jersey, setJersey] = useState(player.jerseyNumber?.toString() ?? "");
  const [phone, setPhone] = useState(player.phone ?? "");
  const [contactPreference, setContactPreference] = useState(player.contactPreference ?? "");
  const [warnings, setWarnings] = useState(offences.warnings.toString());
  const [matchesBanned, setMatchesBanned] = useState(offences.matchesBanned.toString());
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    const trimmedPhone = phone.replace(/\D/g, "");
    if (trimmedPhone.length > 0 && trimmedPhone.length !== 10) {
      setFailed(true);
      setMessage("Mobile number must be exactly 10 digits.");
      return;
    }
    setSaving(true); setMessage(null); setFailed(false);
    if (name.trim().length === 0) {
      setFailed(true);
      setMessage("Player name cannot be empty.");
      setSaving(false);
      return;
    }
    try {
      const { data, error } = await supabase.from("players").update({
        name: name.trim(),
        position: position.trim() || null,
        // A past season keeps its own value; only the newest one is stored on the profile.
        ...(store.past ? {} : { market_value: marketValue.trim() || null }),
        preferred_foot: foot || "right",
        jersey_number: jersey === "" ? null : Number(jersey),
        phone: trimmedPhone || null,
        contact_preference: contactPreference === "" ? null : contactPreference,
        ...(locked ? {} : offencesToStore(player.slug, { warnings: whole(warnings), matchesBanned: whole(matchesBanned) })),
      }).eq("id", player.id).select("id").single();
      if (error) throw error;
      if (!data) throw new Error("Player details were not saved.");
      if (store.past) {
        const { data: row, error: valueError } = await supabase.from("season_rosters").update({ market_value: marketValue.trim() || null }).eq("season", season).eq("player_id", player.id).select("id");
        if (valueError) throw new Error(valueError.message);
        if (!row || row.length === 0) throw new Error(`The Season ${season} market value was not saved. Check that you are signed in as the league admin, then try again.`);
      }
      await refresh();
      setMessage("Player details published.");
    } catch (error) {
      setFailed(true); setMessage(error instanceof Error ? error.message : "Unable to save player details.");
    } finally { setSaving(false); }
  }

  return <form onSubmit={save} aria-label={`Details for ${player.name}`} className="mt-3 grid w-full gap-3 sm:grid-cols-2 lg:grid-cols-4">
    <label className="text-xs font-semibold text-muted-foreground">Name<input required aria-label={`Name for ${player.name}`} className={inputClass} value={name} onChange={(e) => setName(e.target.value)} maxLength={60} /></label>
    <label className="text-xs font-semibold text-muted-foreground">Position<input aria-label={`Position for ${player.name}`} className={inputClass} value={position} onChange={(e) => setPosition(e.target.value)} maxLength={80} /></label>
    <label className="text-xs font-semibold text-muted-foreground">Market Value (Season {season})<input aria-label={`Market value for ${player.name}`} className={inputClass} value={marketValue} onChange={(e) => setMarketValue(e.target.value)} maxLength={80} /></label>
    <label className="text-xs font-semibold text-muted-foreground">Preferred Foot<select required aria-label={`Preferred foot for ${player.name}`} className={inputClass} value={foot} onChange={(e) => setFoot(e.target.value)}><option value="" disabled>Not set</option><option value="right">Right</option><option value="left">Left</option><option value="both">Both</option></select></label>
    <label className="text-xs font-semibold text-muted-foreground">Jersey Number<input aria-label={`Jersey number for ${player.name}`} className={inputClass} type="number" min={0} max={99} step={1} value={jersey} onChange={(e) => setJersey(e.target.value)} /></label>
    <label className="text-xs font-semibold text-muted-foreground">Mobile Number<input aria-label={`Mobile number for ${player.name}`} className={inputClass} type="text" inputMode="numeric" maxLength={10} placeholder="10 digits" value={phone} onChange={(e) => setPhone(e.target.value.replace(/\D/g, ""))} /></label>
    <label className="text-xs font-semibold text-muted-foreground">Contact Preference<select aria-label={`Contact preference for ${player.name}`} className={inputClass} value={contactPreference} onChange={(e) => setContactPreference(e.target.value)}><option value="">Not set</option><option value="call">Call only</option><option value="whatsapp">WhatsApp only</option><option value="both">Both</option></select></label>
    <label className="text-xs font-semibold text-muted-foreground">Warnings (Season {season})<input disabled={locked} aria-label={`Warnings for ${player.name}`} className={inputClass} type="number" min={0} step={1} value={warnings} onChange={(e) => setWarnings(e.target.value)} /></label>
    <label className="text-xs font-semibold text-muted-foreground">Matches Banned (Season {season})<input disabled={locked} aria-label={`Matches banned for ${player.name}`} className={inputClass} type="number" min={0} step={1} value={matchesBanned} onChange={(e) => setMatchesBanned(e.target.value)} /></label>
    {store.past && <p className="text-xs text-muted-foreground sm:col-span-2 lg:col-span-4">The market value is saved for Season {season} only. The other details are shared by every season.</p>}
    {locked && <p className="text-xs text-muted-foreground sm:col-span-2 lg:col-span-4">Season {season} warnings and bans can't be changed here.</p>}
    <div className="flex items-end lg:col-span-4"><Button type="submit" disabled={saving} aria-label={`Save details for ${player.name}`}>{saving ? "Saving…" : "Save details"}</Button></div>
    {message && <p role="status" className={`text-sm lg:col-span-4 ${failed ? "text-destructive" : "text-primary"}`}>{message}</p>}
  </form>;
}
