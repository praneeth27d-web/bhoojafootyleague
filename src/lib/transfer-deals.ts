export type DealType = "cash" | "swap";
export type DealInput = {
  dealType: DealType; playerId: string; fromSlug: string; toSlug: string;
  swapPlayerId: string; swapTeamSlug?: string; fee: string; feePayerSlug: string;
};

export function validateTransferDeal(deal: DealInput): string | null {
  if (!deal.playerId) return "Choose a player.";
  if (!deal.fromSlug || deal.fromSlug === deal.toSlug) return "Choose a different joining club.";
  if (!/^\d+(\.\d{1,2})?$/.test(deal.fee) || !Number.isFinite(Number(deal.fee))) return "Enter a non-negative fee with at most two decimal places.";
  const fee = Number(deal.fee);
  if (deal.dealType === "cash" && fee <= 0) return "Cash deals need a fee greater than zero.";
  if (deal.dealType === "swap" && (!deal.swapPlayerId || deal.swapPlayerId === deal.playerId || deal.swapTeamSlug !== deal.toSlug)) return "Choose a different player from the joining club for the swap.";
  if (fee > 0 && ![deal.fromSlug, deal.toSlug].includes(deal.feePayerSlug)) return "Choose the club paying the fee.";
  if (deal.dealType === "cash" && deal.feePayerSlug !== deal.toSlug) return "The joining club pays the cash fee.";
  return null;
}

export type SeasonRoster = { season: number; player_id: string; team_slug: string; captain: boolean; vice_captain: boolean; loan_from_slug?: string | null; loan_until?: string | null; market_value?: string | null; squad_order?: number | null };

export function rosterForSeason(rosters: SeasonRoster[], season: number): SeasonRoster[] {
  const rosterSeason = Math.max(0, ...rosters.filter((r) => r.season <= season).map((r) => r.season));
  return rosters.filter((r) => r.season === rosterSeason);
}

export function transferFeeLabel(feeCr: number | null): string {
  return feeCr === null ? "Fee not recorded" : `₹${feeCr}cr`;
}

export type LoanInput = { playerId: string; fromSlug: string; toSlug: string; loanFromSlug: string | null; fee: string; date: string; loanUntil: string };

export function validateLoan(deal: LoanInput): string | null {
  if (!deal.playerId) return "Choose a player.";
  if (deal.loanFromSlug) return "Player is already on loan; end the loan first.";
  if (!deal.fromSlug || !deal.toSlug || deal.fromSlug === deal.toSlug) return "Choose a different joining club.";
  if (!/^\d+(\.\d{1,2})?$/.test(deal.fee) || !Number.isFinite(Number(deal.fee))) return "Enter a non-negative fee with at most two decimal places.";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(deal.date)) return "Choose a loan start date.";
  if (deal.loanUntil && deal.loanUntil < deal.date) return "Loan end date cannot be before the start date.";
  return null;
}

export function transferDealLabel(type: string): string {
  return ({ cash: "All cash deal", swap: "Swap deal", loan: "Loan deal", loan_return: "Loan ended" } as Record<string, string>)[type] ?? "Transfer";
}

type FeeDeal = { dealType: string; fromSlug: string | null; toSlug: string };

/** A finished loan has no fee, and an unattached player has no club to pay. */
export const canEditFee = (deal: FeeDeal) => deal.dealType !== "loan_return" && !!deal.fromSlug;

/** Checks a corrected fee for a recorded transfer and returns what to store: only a swap can be paid by either club. */
export function feeChange(deal: FeeDeal, fee: string, payerSlug: string): { error: string } | { fee_cr: number; fee_payer_slug: string | null } {
  if (!canEditFee(deal)) return { error: "This record has no fee to edit." };
  const text = fee.trim();
  if (!/^\d+(\.\d{1,2})?$/.test(text)) return { error: "Enter a fee of zero or more with at most two decimal places." };
  const amount = Number(text);
  if (deal.dealType === "cash" && amount <= 0) return { error: "Cash deals need a fee greater than zero." };
  if (amount === 0) return { fee_cr: 0, fee_payer_slug: null };
  const payer = deal.dealType === "swap" ? payerSlug : deal.toSlug;
  if (payer !== deal.fromSlug && payer !== deal.toSlug) return { error: "Choose the club paying the fee." };
  return { fee_cr: amount, fee_payer_slug: payer };
}
