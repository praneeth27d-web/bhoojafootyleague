import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { FINANCE_STARTED_AT, type FinanceTransfer, type FundGrant } from "./finance";

export const financeQueryKey = ["finance", FINANCE_STARTED_AT] as const;

export function useFinance() {
  const qc = useQueryClient();
  const query = useQuery({
    queryKey: financeQueryKey,
    queryFn: async () => {
      const [tr, gr] = await Promise.all([
        supabase.from("transfers").select("id,from_slug,to_slug,fee_cr,fee_payer_slug,happened_on,created_at,deal_type").gte("created_at", FINANCE_STARTED_AT),
        supabase.from("club_fund_grants").select("id,club_slug,amount_cr,granted_on,created_at,note,season").gte("created_at", FINANCE_STARTED_AT),
      ]);
      if (tr.error) throw tr.error;
      if (gr.error) throw gr.error;
      return { transfers: (tr.data ?? []) as FinanceTransfer[], grants: (gr.data ?? []) as (FundGrant & { season: number })[] };
    },
  });
  useEffect(() => {
    const ch = supabase.channel(`finance-${Math.random().toString(36).slice(2)}`);
    for (const table of ["transfers", "club_fund_grants"]) {
      ch.on("postgres_changes", { event: "*", schema: "public", table }, () => void qc.invalidateQueries({ queryKey: financeQueryKey }));
    }
    ch.subscribe();
    return () => void supabase.removeChannel(ch);
  }, [qc]);
  return query;
}
