/** Everything that disappears with a player, plus anything that stops them being deleted. */
export type PlayerRecords = {
  goals: number;
  goalsWithAssist: number;
  assists: number;
  matches: number;
  cards: number;
  penaltyEvents: number;
  playerOfTheMatch: number;
  awardPicks: number;
  transfers: number;
  usedInSwaps: number;
  saves?: number;
};

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Plain-language list of what deleting a player permanently would change. */
export function describePlayerRecords(r: PlayerRecords): string[] {
  const lines: string[] = [];
  if (r.matches) lines.push(`${count(r.matches, "match lineup", "match lineups")} will no longer show them`);
  if (r.goals) lines.push(`${count(r.goals, "goal", "goals")} will disappear from match pages (final scores stay the same)`);
  if (r.goalsWithAssist) lines.push(`teammates will lose ${count(r.goalsWithAssist, "assist", "assists")} made for those goals`);
  if (r.assists) lines.push(`${count(r.assists, "goal", "goals")} by teammates will no longer show an assist`);
  if (r.cards) lines.push(`${count(r.cards, "card", "cards")} will be removed`);
  if (r.saves) lines.push(`${count(r.saves, "save", "saves")} will be removed`);
  if (r.penaltyEvents) lines.push(`${count(r.penaltyEvents, "penalty record", "penalty records")} will be removed`);
  if (r.playerOfTheMatch) lines.push(`${count(r.playerOfTheMatch, "match", "matches")} will have no Player of the Match`);
  if (r.awardPicks) lines.push(`${count(r.awardPicks, "award pick", "award picks")} will be removed`);
  if (r.transfers) lines.push(`${count(r.transfers, "transfer", "transfers")} will be removed, which can change club budgets in Finance`);
  return lines;
}

/** The admin has to type the player's name, so a stray tap can never delete anyone. */
export const confirmsName = (typed: string, name: string) => typed.trim().toLowerCase() === name.trim().toLowerCase() && name.trim() !== "";
