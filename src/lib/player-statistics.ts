import { keeperGame, savePercentage, SAVES_FROM_SEASON } from "./save-rate";
import { PENALTY_DETAILS_FROM_SEASON, penaltyRecord } from "./penalty-saves";

export type StatMatch = { id: string; status: string; potm_player_id: string | null; season?: number; home_goals?: number | null; away_goals?: number | null };
export type StatGoal = { match_id: string; scorer_id: string; assist_id: string | null; is_penalty: boolean; is_own_goal: boolean; created_at?: string };
export type StatLineup = { match_id: string; player_id: string; played: boolean; is_replacement: boolean; side?: "home" | "away"; role?: string; position_index?: number; saves?: number | null; goals_conceded?: number | null };
export type StatSub = { match_id: string; player_out_id: string; player_in_id: string; side: string; created_at?: string };
export type StatCard = { match_id: string; player_id: string; card_type: string };
export type StatPenalty = { match_id: string; player_id: string; event_type: string };

export function compareStatisticValues(a: number, b: number, better: "higher" | "lower") {
  return better === "lower" ? a - b : b - a;
}

export function calculatePlayerStatistics(playerId: string, data: { matches: StatMatch[]; goals: StatGoal[]; lineups: StatLineup[]; cards: StatCard[]; penaltyEvents: StatPenalty[]; subs?: StatSub[] }) {
  const completed = new Set(data.matches.filter((m) => m.status === "completed").map((m) => m.id));
  const replacements = new Set(data.lineups.filter((l) => l.player_id === playerId && l.is_replacement).map((l) => l.match_id));
  const eligible = (matchId: string) => completed.has(matchId) && !replacements.has(matchId);
  const goals = data.goals.filter((g) => eligible(g.match_id) && !g.is_own_goal);
  const scored = goals.filter((g) => g.scorer_id === playerId);
  const perMatch = new Map<string, number>();
  for (const g of scored) perMatch.set(g.match_id, (perMatch.get(g.match_id) ?? 0) + 1);
  const cards = data.cards.filter((c) => c.player_id === playerId && eligible(c.match_id));
  const penalties = data.penaltyEvents.filter((e) => e.player_id === playerId && eligible(e.match_id));
  const penaltyGoals = scored.filter((g) => g.is_penalty).length;
  const penaltiesMissed = penalties.filter((e) => e.event_type === "missed").length;
  const attempts = penaltyGoals + penaltiesMissed;
  const detailed = data.matches.filter((m) => (m.season ?? PENALTY_DETAILS_FROM_SEASON) >= PENALTY_DETAILS_FROM_SEASON);
  const recorded = detailed.length > 0 || data.matches.length === 0;
  let saved = 0;
  let letIn = 0;
  for (const match of detailed) {
    if (!eligible(match.id)) continue;
    const lineup = data.lineups.filter((l) => l.match_id === match.id);
    if (!lineup.some((l) => l.player_id === playerId)) continue;
    const keeper = (side: "home" | "away") => lineup.find((l) => l.side === side && l.role === "starter" && l.position_index === 0)?.player_id ?? null;
    const record = penaltyRecord(playerId, {
      keepers: { home: keeper("home"), away: keeper("away") },
      swaps: (data.subs ?? []).filter((s) => s.match_id === match.id).map((s) => ({ side: s.side === "away" ? "away" : "home", outId: s.player_out_id, inId: s.player_in_id, at: s.created_at ?? null })),
      scored: data.goals.filter((g) => g.match_id === match.id && g.is_penalty && !g.is_own_goal).flatMap((g) => {
        const side = lineup.find((l) => l.player_id === g.scorer_id)?.side;
        return side ? [{ side, at: g.created_at ?? null }] : [];
      }),
      savedBy: penalties.filter((e) => e.match_id === match.id && e.event_type === "saved").map((e) => e.player_id),
    });
    saved += record.saved;
    letIn += record.letIn;
  }
  const inGoal = data.matches.flatMap((match) => {
    if (!eligible(match.id)) return [];
    const lineup = data.lineups.filter((l) => l.match_id === match.id);
    const game = keeperGame(playerId, {
      season: match.season ?? SAVES_FROM_SEASON,
      lineup: lineup.map((l) => ({ playerId: l.player_id, side: l.side ?? "home", starter: l.role === "starter", place: l.position_index ?? -1, saves: l.saves ?? null, conceded: l.goals_conceded ?? null })),
      swaps: (data.subs ?? []).filter((s) => s.match_id === match.id).map((s) => ({ side: s.side === "away" ? "away" : "home", outId: s.player_out_id, inId: s.player_in_id, at: s.created_at ?? null })),
      score: { home: match.home_goals ?? 0, away: match.away_goals ?? 0 },
      goals: data.goals.filter((g) => g.match_id === match.id).flatMap((g) => {
        const side = lineup.find((l) => l.player_id === g.scorer_id)?.side;
        return side ? [{ against: (side === "home") === g.is_own_goal ? "home" as const : "away" as const, at: g.created_at ?? null }] : [];
      }),
    });
    return game ? [game] : [];
  });
  const saves = inGoal.reduce((total, g) => total + g.saves, 0);
  return {
    saves: inGoal.length ? saves : null,
    savePercentage: inGoal.length ? savePercentage(saves, inGoal.reduce((total, g) => total + g.conceded, 0)) : null,
    appearances: new Set(data.lineups.filter((l) => l.player_id === playerId && l.played && eligible(l.match_id)).map((l) => l.match_id)).size,
    goals: scored.length,
    /** Matches with three goals or more. Six in one match is still one. */
    hatTricks: [...perMatch.values()].filter((n) => n >= 3).length,
    ownGoals: data.goals.filter((g) => g.scorer_id === playerId && g.is_own_goal && eligible(g.match_id)).length,
    assists: goals.filter((g) => g.assist_id === playerId).length,
    potm: data.matches.filter((m) => m.potm_player_id === playerId && eligible(m.id)).length,
    penaltyGoals,
    penaltiesMissed,
    penaltiesEarned: penalties.filter((e) => e.event_type === "earned").length,
    penaltyConversion: attempts ? penaltyGoals / attempts * 100 : null,
    penaltySaves: recorded ? saved : null,
    penaltySaveRate: recorded && saved + letIn > 0 ? saved / (saved + letIn) * 100 : null,
    penaltiesGivenAway: recorded ? penalties.filter((e) => e.event_type === "conceded").length : null,
    yellowCards: cards.reduce((total, card) => total + (card.card_type === "second_yellow_red" ? 2 : card.card_type === "yellow" ? 1 : 0), 0),
    redCards: cards.filter((c) => c.card_type === "red" || c.card_type === "second_yellow_red").length,
  };
}