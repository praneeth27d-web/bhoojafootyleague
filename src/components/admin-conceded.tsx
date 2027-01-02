import { useState } from "react";
import { adminDb } from "@/lib/admin-db";
import { teamName, type Match, type MatchLineup } from "@/lib/league";
import { keeperMatch } from "@/lib/player-web";
import { concededInGoal, SAVES_FROM_SEASON } from "@/lib/save-rate";

const selectClass = "rounded-md border border-border bg-surface px-2 py-1.5 text-sm outline-none focus:border-primary";

/** Splits a finished match's goals between everyone who kept goal. A keeper left on Automatic gets the goals nobody else was given. */
export function AdminConceded({ match, refresh }: { match: Match; refresh: () => Promise<void> }) {
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null);
  if (match.season < SAVES_FROM_SEASON) return null;

  async function save(entry: MatchLineup, value: number | null) {
    if (saving) return;
    setSaving(true); setMessage(null);
    try {
      const { error } = await adminDb.from("match_lineups").update({ goals_conceded: value }).eq("id", entry.id);
      if (error) setMessage({ text: error.message, ok: false });
      else { await refresh(); setMessage({ text: value === null ? `${entry.playerName} is back to automatic.` : `${entry.playerName}: ${value} conceded.`, ok: true }); }
    } finally { setSaving(false); }
  }

  const data = keeperMatch(match);
  return <section aria-label="Goals conceded" className="space-y-3 border-t border-border pt-3">
    <div>
      <h4 className="text-xs font-bold uppercase text-muted-foreground">Goals conceded by each goalkeeper</h4>
      <p className="mt-1 text-xs text-muted-foreground">If more than one player kept goal, choose how many each one let in. Automatic gives a goalkeeper the goals nobody else was given.</p>
    </div>
    {(["home", "away"] as const).map((side) => {
      const total = (side === "home" ? match.awayGoals : match.homeGoals) ?? 0;
      const squad = match.lineups.filter((l) => l.side === side);
      const conceded = (l: MatchLineup) => concededInGoal(l.playerId, data);
      const keepers = squad.filter((l) => conceded(l) !== null);
      const others = squad.filter((l) => conceded(l) === null);
      const given = squad.reduce((sum, l) => sum + (l.goalsConceded ?? 0), 0);
      const shared = keepers.reduce((sum, l) => sum + (conceded(l) ?? 0), 0);
      const club = teamName(side === "home" ? match.homeSlug : match.awaySlug);
      return <div key={side} className="space-y-2 rounded-md border border-border bg-surface p-3">
        <p className="flex justify-between gap-2 text-sm font-semibold"><span>{club}</span><span className="text-muted-foreground">{total} conceded</span></p>
        {keepers.map((l) => <label key={l.id} className="flex items-center justify-between gap-2 text-sm">
          <span className="min-w-0 truncate">{l.playerName}</span>
          <select className={selectClass} aria-label={`Goals conceded by ${l.playerName}`} value={l.goalsConceded ?? ""} disabled={saving} onChange={(e) => void save(l, e.target.value === "" ? null : Number(e.target.value))}>
            <option value="">{l.goalsConceded == null ? `Automatic (${conceded(l)})` : "Automatic"}</option>
            {Array.from({ length: Math.max(l.goalsConceded ?? 0, total - given + (l.goalsConceded ?? 0)) + 1 }, (_, n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </label>)}
        {others.length > 0 && <select className={`w-full ${selectClass}`} aria-label={`Add another ${club} goalkeeper`} value="" disabled={saving} onChange={(e) => { const entry = others.find((l) => l.id === e.target.value); if (entry) void save(entry, 0); }}>
          <option value="">Add another player who kept goal</option>
          {others.map((l) => <option key={l.id} value={l.id}>{l.playerName}</option>)}
        </select>}
        {keepers.length > 0 && shared !== total && <p role="alert" className="text-xs font-semibold text-destructive">These add up to {shared}, but {club} conceded {total}. {shared > total && given <= total ? "Choose a number for one of them." : "Please change the numbers."}</p>}
      </div>;
    })}
    {message && <p role="status" className={`text-sm font-semibold ${message.ok ? "text-primary" : "text-destructive"}`}>{message.text}</p>}
  </section>;
}
