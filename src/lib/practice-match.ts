import type { BestLineup } from "./best-lineup";
import type { Match, MatchLineup, Player } from "./league";
import type { CardRow, GoalRow, PenaltyRow, SaveRow } from "./match-store";

/** A pretend match. It only ever lives in the page's memory: nothing here may read from or write to the database. */
export const PRACTICE_ID = "practice";
export type PracticeKind = "league" | "final";

type Side = { slug: string; lineup: BestLineup };

export function createPracticeMatch(home: Side, away: Side, kind: PracticeKind, season: number, now: Date): Match {
  const entries = (side: "home" | "away", { slug, lineup }: Side): MatchLineup[] => {
    const entry = (player: Player, role: MatchLineup["role"], positionIndex: number): MatchLineup => ({
      id: `${PRACTICE_ID}-${side}-${player.id}`, playerId: player.id, playerSlug: player.slug, playerName: player.name, playerTeamSlug: slug, jerseyNumber: player.jerseyNumber,
      captain: player.captain, viceCaptain: player.viceCaptain, side, role, positionIndex, played: role === "starter", isReplacement: false, marketValue: player.marketValue,
    });
    return [
      ...[lineup.goalkeeper, ...lineup.rows.flat()].flatMap((player, index) => (player ? [entry(player, "starter", index)] : [])),
      ...lineup.bench.map((player, index) => entry(player, "substitute", index)),
    ];
  };
  return {
    id: PRACTICE_ID, season, round: kind === "final" ? "Final" : null, matchday: 1, date: now.toISOString(), homeSlug: home.slug, awaySlug: away.slug, venue: "Practice",
    status: "upcoming", livePeriod: "first", periodStartedAt: null, extraTimeFirst: 0, extraTimeSecond: 0, shootout: [], homeGoals: null, awayGoals: null,
    goals: [], lineups: [...entries("home", home), ...entries("away", away)], cards: [], penaltyEvents: [], substitutions: [],
    homeFormation: home.lineup.formation, awayFormation: away.lineup.formation, potmId: null, potmSlug: null, potmName: null, potmTeamSlug: null,
  };
}

/** The same column names the real controls save, applied to the pretend match. */
export type PracticePatch = {
  status?: string; live_period?: string; period_started_at?: string | null; extra_time_first?: number; extra_time_second?: number;
  home_goals?: number | null; away_goals?: number | null; shootout?: unknown;
};

export function patchPractice(match: Match, patch: PracticePatch): Match {
  return {
    ...match,
    ...(patch.status !== undefined && { status: patch.status as Match["status"] }),
    ...(patch.live_period !== undefined && { livePeriod: patch.live_period as Match["livePeriod"] }),
    ...(patch.period_started_at !== undefined && { periodStartedAt: patch.period_started_at }),
    ...(patch.extra_time_first !== undefined && { extraTimeFirst: patch.extra_time_first }),
    ...(patch.extra_time_second !== undefined && { extraTimeSecond: patch.extra_time_second }),
    ...(patch.home_goals !== undefined && { homeGoals: patch.home_goals }),
    ...(patch.away_goals !== undefined && { awayGoals: patch.away_goals }),
    ...(patch.shootout !== undefined && { shootout: patch.shootout as NonNullable<Match["shootout"]> }),
  };
}

const inLineup = (match: Match, playerId: string | null) => match.lineups.find((l) => l.playerId === playerId);

export function addPracticeGoal(match: Match, goal: GoalRow, id: string, now: Date): Match {
  const scorer = inLineup(match, goal.scorer_id);
  const assist = inLineup(match, goal.assist_id);
  return {
    ...match,
    goals: [...match.goals, {
      id, minute: goal.minute, scorerId: goal.scorer_id, scorerSlug: scorer?.playerSlug ?? "", scorerName: scorer?.playerName ?? "Unknown", scorerTeamSlug: scorer?.playerTeamSlug ?? null,
      assistId: goal.assist_id, assistSlug: assist?.playerSlug ?? null, assistName: assist?.playerName ?? null, isPenalty: goal.is_penalty, isOwnGoal: goal.is_own_goal, recordedAt: now.toISOString(),
    }],
  };
}

const eventBase = (match: Match, playerId: string, minute: number, id: string, now: Date) => {
  const player = inLineup(match, playerId);
  return { id, playerId, playerName: player?.playerName ?? "Unknown", side: player?.side ?? ("home" as const), minute, recordedAt: now.toISOString() };
};

export const addPracticeCard = (match: Match, card: CardRow, id: string, now: Date): Match => ({ ...match, cards: [...match.cards, { ...eventBase(match, card.player_id, card.minute, id, now), cardType: card.card_type }] });
export const addPracticePenalty = (match: Match, event: PenaltyRow, id: string, now: Date): Match => ({ ...match, penaltyEvents: [...match.penaltyEvents, { ...eventBase(match, event.player_id, event.minute, id, now), eventType: event.event_type }] });
export const removePractice = (match: Match, id: string): Match => ({ ...match, goals: match.goals.filter((g) => g.id !== id), cards: match.cards.filter((c) => c.id !== id), penaltyEvents: match.penaltyEvents.filter((e) => e.id !== id) });
export const markPracticePlayed = (match: Match, ids: string[]): Match => ({ ...match, lineups: match.lineups.map((l) => (ids.includes(l.playerId) ? { ...l, played: true } : l)) });
export function addPracticeSave(match: Match, save: SaveRow, id: string, now: Date): Match {
  const entry = inLineup(match, save.player_id);
  if (match.season < 3 || !entry) return match;
  return { ...match, saveEvents: [...(match.saveEvents ?? []), { id, playerId: entry.playerId, playerName: entry.playerName, side: entry.side, minute: save.minute, recordedAt: now.toISOString() }], lineups: match.lineups.map((l) => l.playerId === save.player_id ? { ...l, saves: (l.saves ?? 0) + 1 } : l) };
}
export function removePracticeSave(match: Match, id: string): Match {
  const event = match.saveEvents?.find((e) => e.id === id);
  if (!event) return match;
  return { ...match, saveEvents: (match.saveEvents ?? []).filter((e) => e.id !== id), lineups: match.lineups.map((l) => l.playerId === event.playerId ? { ...l, saves: Math.max(0, (l.saves ?? 0) - 1) } : l) };
}

/** Moves the clock on, so a whole match can be tried in a minute or two. */
export function skipMinutes(match: Match, minutes: number): Match {
  return match.periodStartedAt ? { ...match, periodStartedAt: new Date(Date.parse(match.periodStartedAt) - minutes * 60_000).toISOString() } : match;
}
