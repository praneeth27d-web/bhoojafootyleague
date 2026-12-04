import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Card } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { Plus, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useClubs } from "@/lib/club-data";
import { buildLedger, formatCr } from "@/lib/finance";
import { financeQueryKey, useFinance } from "@/lib/finance-data";

export function FinanceAdmin({ activeSeason }: { activeSeason: number }) {
  const qc = useQueryClient();
  const { teams, teamName } = useClubs(activeSeason);
  const { data, isLoading, error: financeError } = useFinance();
  const [club, setClub] = useState("");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const target = club || teams[0]?.slug || "";

  async function add() {
    if (busy) return;
    setMsg(null);
    if (!teams.some((t) => t.slug === target)) return setMsg("Choose a club in this season.");
    if (!date) return setMsg("Choose a date.");
    if (!/^\d+(\.\d{1,2})?$/.test(amount) || Number(amount) <= 0) return setMsg("Enter an amount above 0 (up to two decimals).");
    setBusy(true);
    const { error } = await supabase.from("club_fund_grants").insert({ club_slug: target, amount_cr: Number(amount), season: activeSeason, granted_on: date });
    setBusy(false);
    if (error) return setMsg(error.message);
    setAmount("");
    setMsg(`Added ₹${amount}cr to ${teamName(target)}.`);
    await qc.invalidateQueries({ queryKey: financeQueryKey });
  }

  async function remove(id: string) {
    if (busy) return;
    if (!confirm("Remove this League Distribution?")) return;
    const { error } = await supabase.from("club_fund_grants").delete().eq("id", id);
    if (error) return setMsg(error.message);
    await qc.invalidateQueries({ queryKey: financeQueryKey });
  }

  const field = "h-9 rounded-md border border-border bg-background px-2 text-sm";
  return (
    <div className="space-y-5">
      <Card title="Add money to a club">
        <div className="grid gap-3 px-4 py-4 sm:grid-cols-4">
          <label className="grid gap-1 text-xs font-semibold">Club
            <select aria-label="Club" className={field} value={target} onChange={(e) => setClub(e.target.value)}>
              {teams.map((t) => <option key={t.slug} value={t.slug}>{t.name}</option>)}
            </select>
          </label>
          <label className="grid gap-1 text-xs font-semibold">Amount (₹cr)
            <input aria-label="Amount (₹cr)" inputMode="decimal" className={field} value={amount} onChange={(e) => setAmount(e.target.value)} />
          </label>
          <label className="grid gap-1 text-xs font-semibold">Date
            <input type="date" className={field} value={date} onChange={(e) => setDate(e.target.value)} />
          </label>
          <Button disabled={busy || isLoading || Boolean(financeError)} onClick={add} className="self-end"><Plus />{busy ? "Adding…" : "Add League Distribution"}</Button>
        </div>
        {msg && <p role="status" className="px-4 pb-4 text-sm font-semibold">{msg}</p>}
        {financeError && <p role="alert" className="px-4 pb-4 text-sm text-destructive">Unable to load Finance. Please try again.</p>}
      </Card>
      <Card title="Club balances">
        <ul className="divide-y divide-border">
          {teams.map((t) => {
            const bal = data ? buildLedger(t.slug, data.transfers, data.grants).at(-1)?.balance ?? 0 : 0;
            return <li key={t.slug} className="flex justify-between px-4 py-2 text-sm"><span>{t.name}</span><span className="font-semibold tabular-nums">{isLoading ? "…" : financeError ? "—" : formatCr(bal)}</span></li>;
          })}
        </ul>
      </Card>
      <Card title="League Distributions">
        <ul className="divide-y divide-border">
          {(data?.grants ?? []).slice().sort((a, b) => b.granted_on.localeCompare(a.granted_on)).map((g) => (
            <li key={g.id} className="flex items-center justify-between gap-3 px-4 py-2 text-sm">
              <span className="min-w-0 truncate">{teamName(g.club_slug)} · {g.granted_on}</span>
              <span className="flex shrink-0 items-center gap-3"><span className="font-semibold tabular-nums">{formatCr(Number(g.amount_cr))}</span>
                <Button variant="ghost" size="icon" title="Remove League Distribution" aria-label={`Remove League Distribution for ${teamName(g.club_slug)}`} onClick={() => remove(g.id)}><Trash2 /></Button></span>
            </li>
          ))}
          {!data?.grants.length && <li className="px-4 py-6 text-center text-sm text-muted-foreground">None yet.</li>}
        </ul>
      </Card>
    </div>
  );
}
