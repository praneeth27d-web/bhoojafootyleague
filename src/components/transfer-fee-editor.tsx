import { useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useClubs } from "@/lib/club-data";
import { financeQueryKey, useFinance } from "@/lib/finance-data";
import type { Transfer } from "@/lib/league";
import { feeChange } from "@/lib/transfer-deals";

const inputClass = "mt-1 w-full rounded-md border border-border bg-surface px-3 py-2 text-sm text-foreground outline-none focus:border-primary";

/** Corrects the fee of a recorded transfer. Squads are not touched; club balances follow the new fee. */
export function TransferFeeEditor({ transfer, refresh, onClose, onSaved }: { transfer: Transfer; refresh: () => Promise<void>; onClose: () => void; onSaved: () => void }) {
  const { teamName } = useClubs();
  const queryClient = useQueryClient();
  const [fee, setFee] = useState(transfer.feeCr === null ? "" : String(transfer.feeCr));
  const [payer, setPayer] = useState(transfer.feePayerSlug ?? transfer.toSlug);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Deals recorded before club finances started never count towards a balance.
  const inFinance = useFinance().data?.transfers.some((t) => t.id === transfer.id) ?? null;
  const isSwap = transfer.dealType === "swap";

  async function save(event: FormEvent) {
    event.preventDefault();
    if (saving) return;
    const change = feeChange(transfer, fee, payer);
    if ("error" in change) { setError(change.error); return; }
    setSaving(true); setError(null);
    try {
      const { data, error: err } = await supabase.from("transfers").update(change).eq("id", transfer.id).select("id");
      if (err) throw new Error(err.message);
      if (!data || data.length === 0) throw new Error("The fee was not saved. Check that you are signed in as the league admin, then try again.");
      await Promise.all([refresh(), queryClient.invalidateQueries({ queryKey: financeQueryKey })]);
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save this fee. Please try again.");
      setSaving(false);
    }
  }

  return (
    <form onSubmit={save} aria-label={`Edit fee for ${transfer.playerName}`} className="space-y-3 border-t border-border bg-surface-muted px-4 py-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-xs font-semibold text-muted-foreground">
          {transfer.dealType === "loan" ? "Loan fee (₹cr)" : isSwap ? "Additional fee (₹cr)" : "Transfer fee (₹cr)"}
          <input autoFocus required type="number" inputMode="decimal" min={transfer.dealType === "cash" ? "0.01" : "0"} step="0.01" className={inputClass} value={fee} onChange={(e) => setFee(e.target.value)} />
        </label>
        {isSwap && Number(fee) > 0 && transfer.fromSlug && (
          <label className="block text-xs font-semibold text-muted-foreground">
            Fee paid by
            <select className={inputClass} value={payer} onChange={(e) => setPayer(e.target.value)}>
              <option value={transfer.toSlug}>{teamName(transfer.toSlug)}</option>
              <option value={transfer.fromSlug}>{teamName(transfer.fromSlug)}</option>
            </select>
          </label>
        )}
      </div>
      <p className="text-xs text-muted-foreground">{inFinance === null ? "" : inFinance ? "Both clubs' balances will update to match. " : "This deal is from before club finances started, so balances won't change. "}Squads stay the same.</p>
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={saving}><Save />{saving ? "Saving…" : "Save fee"}</Button>
        <Button type="button" size="sm" variant="outline" disabled={saving} onClick={onClose}>Cancel</Button>
      </div>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </form>
  );
}
