export type FinanceTransfer = { id: string; from_slug: string | null; to_slug: string; fee_cr: number | string | null; fee_payer_slug: string | null; happened_on: string; created_at: string; deal_type: string };
export type FundGrant = { id: string; club_slug: string; amount_cr: number | string; granted_on: string; created_at: string; note: string | null };
export type LedgerRow = { id: string; date: string; counterparty: string | null; label: string; expense: number; income: number; balance: number };

const round = (n: number) => Math.round(n * 100) / 100;

// Finance begins at activation, not at the start of a season or a deal's backdated date.
export const FINANCE_STARTED_AT = "2026-12-04T01:36:38Z";
export function isFinanceEntry(createdAt: string): boolean {
  return Date.parse(createdAt) >= Date.parse(FINANCE_STARTED_AT);
}

/** Bank-statement ledger for one club. Balances start at 0; income is league grants and fees received. */
export function buildLedger(slug: string, transfers: FinanceTransfer[], grants: FundGrant[]): LedgerRow[] {
  const entries: (Omit<LedgerRow, "balance"> & { sort: string })[] = [];
  for (const g of grants) {
    if (g.club_slug !== slug || !isFinanceEntry(g.created_at)) continue;
    entries.push({ id: g.id, date: g.granted_on, counterparty: null, label: "League Distribution", expense: 0, income: Number(g.amount_cr), sort: g.granted_on + g.created_at });
  }
  for (const t of transfers) {
    if (!isFinanceEntry(t.created_at)) continue;
    const fee = t.fee_cr === null ? 0 : Number(t.fee_cr);
    if (!(fee > 0) || !t.from_slug || !t.fee_payer_slug) continue;
    const receiver = t.fee_payer_slug === t.to_slug ? t.from_slug : t.to_slug;
    if (slug !== t.fee_payer_slug && slug !== receiver) continue;
    const pays = slug === t.fee_payer_slug;
    entries.push({ id: t.id, date: t.happened_on, counterparty: pays ? receiver : t.fee_payer_slug, label: t.deal_type, expense: pays ? fee : 0, income: pays ? 0 : fee, sort: t.happened_on + t.created_at });
  }
  entries.sort((a, b) => a.sort.localeCompare(b.sort));
  let balance = 0;
  return entries.map(({ sort: _s, ...e }) => {
    balance = round(balance + e.income - e.expense);
    return { ...e, balance };
  });
}

/** The money a club has right now, the same figure as "Money left" on its Finance tab. */
export const clubBalance = (slug: string, transfers: FinanceTransfer[], grants: FundGrant[]): number => buildLedger(slug, transfers, grants).at(-1)?.balance ?? 0;

export function formatCr(n: number): string {
  return `${n < 0 ? "−" : ""}₹${Math.abs(round(n))}cr`;
}
