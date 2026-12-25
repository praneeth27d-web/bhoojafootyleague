import type { SeasonRoster } from "./transfer-deals";

type RawMove = {
  id: string; player_id: string; from_slug: string | null; to_slug: string; happened_on: string; created_at?: string; season: number;
  deal_type: string; fee_cr: number | string | null; fee_payer_slug: string | null; swap_player_id: string | null; loan_until?: string | null;
};

export type HistoryStep = {
  key: string;
  season: number;
  /** Null for a move that was never recorded as a transfer, such as the Season 3 league rebalance. */
  date: string | null;
  from: string | null;
  to: string;
  kind: "transfer" | "swap" | "exchange" | "loan" | "loan_return" | "rebalance" | "unrecorded";
  fee: number | null;
  payer: string | null;
  /** Players who went the other way in the same deal. */
  otherWay: string[];
  loanUntil: string | null;
};

/** Barcelona joined in Season 3 and players were spread between clubs to balance the league, without transfers. */
const REBALANCE_SEASON = 3;

/** Where a player started and every move since, oldest first. */
export function transferHistory(playerId: string, transfers: RawMove[], rosters: Pick<SeasonRoster, "season" | "player_id" | "team_slug">[]): { start: { club: string; season: number } | null; steps: HistoryStep[] } {
  const moves = transfers
    .filter((t) => t.player_id === playerId || t.swap_player_id === playerId)
    .sort((a, b) => a.season - b.season || a.happened_on.localeCompare(b.happened_on) || (a.created_at ?? "").localeCompare(b.created_at ?? ""));
  const clubIn = new Map(rosters.filter((r) => r.player_id === playerId).map((r) => [r.season, r.team_slug]));
  const seasons = [...new Set([...clubIn.keys(), ...moves.map((m) => m.season)])].sort((a, b) => a - b);

  let start: { club: string; season: number } | null = null;
  let club: string | null = null;
  const steps: HistoryStep[] = [];
  /** Records the player as being at a club, adding a step when nothing explains how they got there. */
  const arriveAt = (next: string, season: number) => {
    if (club === null) start = { club: next, season };
    else if (club !== next) steps.push({ key: `gap-${season}-${steps.length}`, season, date: null, from: club, to: next, kind: season === REBALANCE_SEASON ? "rebalance" : "unrecorded", fee: null, payer: null, otherWay: [], loanUntil: null });
    club = next;
  };

  for (const season of seasons) {
    const inSeason = moves.filter((m) => m.season === season);
    for (const move of inSeason) {
      const swappedIn = move.swap_player_id === playerId;
      const from = swappedIn ? move.to_slug : move.from_slug;
      const to = swappedIn ? move.from_slug : move.to_slug;
      if (!to) continue;
      if (from) arriveAt(from, season);
      // Older deals saved each player separately, so find who moved the other way between the same clubs that day.
      const opposite = move.deal_type !== "legacy" ? [] : transfers.filter((t) => t.deal_type === "legacy" && t.player_id !== playerId && t.happened_on === move.happened_on && t.from_slug === to && t.to_slug === from).map((t) => t.player_id);
      const otherWay = move.deal_type === "swap" ? [swappedIn ? move.player_id : move.swap_player_id!] : opposite;
      const fee = move.fee_cr === null ? null : Number(move.fee_cr);
      steps.push({
        key: move.id, season, date: move.happened_on, from, to,
        kind: move.deal_type === "swap" ? "swap" : move.deal_type === "loan" ? "loan" : move.deal_type === "loan_return" ? "loan_return" : opposite.length > 0 && !fee ? "exchange" : "transfer",
        fee, payer: move.fee_payer_slug, otherWay, loanUntil: move.loan_until ?? null,
      });
      club = to;
    }
    const listed = clubIn.get(season);
    if (listed) arriveAt(listed, season);
  }
  return { start, steps };
}

export function moveLabel(step: HistoryStep): string {
  switch (step.kind) {
    case "rebalance": return "Rebalance";
    case "unrecorded": return "Not recorded";
    case "loan_return": return "Loan ended";
    case "exchange": return "Exchange";
    case "swap": return "Swap";
    case "loan": return step.fee ? `Loan, ₹${step.fee}cr` : "Loan";
    default: return step.fee === null ? "Fee not recorded" : step.fee === 0 ? "Free" : `₹${step.fee}cr`;
  }
}
