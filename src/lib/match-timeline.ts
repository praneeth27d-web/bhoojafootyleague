import { PENALTY_EVENT_LABELS, type Match } from "./league";
import { ET_HALF_MINUTES, HALF_MINUTES } from "./live-match";

export function hasMatchTimeline(match: Pick<Match, "status" | "livePeriod" | "saveEvents" | "season"> | Pick<Match, "status" | "livePeriod">) {
  return match.status === "live" || (match.status === "completed" && (match.livePeriod === "full_time" || ("season" in match && match.season >= 3 && !!match.saveEvents?.length)));
}

export type TimelineEvent = {
  id: string;
  minute: number | null;
  side: "home" | "away";
  playerId: string;
  playerName: string;
  label: string;
  kind: "goal" | "own_goal" | "yellow" | "red" | "second_yellow_red" | "earned" | "missed" | "saved" | "conceded" | "substitution" | "save";
  assistId?: string | null;
  assistName?: string | null;
  recordedAt?: string | null;
  /** Minute as shown: "7", or "10+2" when it is certain the event was in stoppage time. */
  time: string | null;
  /** Score straight after this goal; missing on other events, or when the goal order isn't certain. */
  score?: { home: number; away: number };
};

type RawEvent = Omit<TimelineEvent, "time" | "score">;

const MAX_GAP_MS = 3 * 60 * 60 * 1000;
/** The clock can run a little past the added time the referee set. */
const STOPPAGE_SLACK = 3;

/**
 * The order the referee recorded events in, or null when it can't be the real order
 * (something was added or corrected later). The second half restarts at minute 11, so a goal
 * in the 13th minute can come after one in the 17th (10+7): minutes alone get that wrong.
 */
function recordedOrder(events: RawEvent[], match: Match) {
  if (events.some((e) => !e.recordedAt)) return null;
  const sorted = [...events].sort((a, b) => Date.parse(a.recordedAt!) - Date.parse(b.recordedAt!));
  const restarts = [HALF_MINUTES, ...(match.round ? [HALF_MINUTES * 2, HALF_MINUTES * 2 + ET_HALF_MINUTES] : [])];
  const times = new Map<string, string>();
  let period: RawEvent[] = [];
  let latest = 0;
  let used = 0;
  for (let i = 0; i < sorted.length; i++) {
    const event = sorted[i]!;
    if (i > 0 && Date.parse(event.recordedAt!) - Date.parse(sorted[i - 1]!.recordedAt!) > MAX_GAP_MS) return null;
    if (event.minute === null) continue;
    if (event.minute < latest) {
      const base = restarts.filter((r) => r > used && r < event.minute!).at(-1);
      if (!base) return null;
      if (base === HALF_MINUTES && match.status !== "live" && latest > base + (match.extraTimeFirst ?? 0) + STOPPAGE_SLACK) return null;
      for (const e of period) if (e.minute! > base) times.set(e.id, `${base}+${e.minute! - base}`);
      used = base;
      period = [];
      latest = 0;
    }
    latest = Math.max(latest, event.minute);
    period.push(event);
  }
  return { sorted, times };
}

function byMinute(events: RawEvent[]) {
  return [...events].sort((a, b) => (a.minute ?? Infinity) - (b.minute ?? Infinity) || (a.recordedAt ?? "").localeCompare(b.recordedAt ?? ""));
}

function putInOrder(events: RawEvent[], match: Match): TimelineEvent[] {
  const isGoal = (e: RawEvent) => e.kind === "goal" || e.kind === "own_goal";
  const goals = events.filter(isGoal);
  const all = recordedOrder(events, match);
  const goalOrder = all ?? recordedOrder(goals, match);
  let ordered: RawEvent[];
  if (all) ordered = all.sorted;
  else {
    ordered = goalOrder ? [...goalOrder.sorted] : byMinute(goals);
    for (const event of byMinute(events.filter((e) => !isGoal(e)))) {
      const at = event.minute === null ? -1 : ordered.findIndex((e) => (e.minute ?? Infinity) > event.minute!);
      if (at < 0) ordered.push(event);
      else ordered.splice(at, 0, event);
    }
  }

  // An untimed goal at the very end may have been filled in later, so its place isn't known.
  const orderKnown = goalOrder ? ordered.filter(isGoal).at(-1)?.minute != null : goals.every((g) => g.minute !== null);
  const total = { home: goals.filter((g) => g.side === "home").length, away: goals.filter((g) => g.side === "away").length };
  const showScores = orderKnown && (match.status === "live" || (total.home === match.homeGoals && total.away === match.awayGoals));
  const running = { home: 0, away: 0 };
  return ordered.map((event) => {
    const time = goalOrder?.times.get(event.id) ?? (event.minute === null ? null : String(event.minute));
    if (!isGoal(event)) return { ...event, time };
    running[event.side]++;
    return { ...event, time, ...(showScores ? { score: { ...running } } : {}) };
  });
}

export function matchTimeline(match: Match): TimelineEvent[] {
  const goals: RawEvent[] = match.goals.map((goal) => {
    const scorerSide = match.lineups.find((entry) => entry.playerId === goal.scorerId)?.side ??
      (goal.scorerTeamSlug === match.awaySlug ? "away" : "home");
    return {
      id: `goal-${goal.id}`, minute: goal.minute,
      side: goal.isOwnGoal ? (scorerSide === "home" ? "away" : "home") : scorerSide,
      playerId: goal.scorerId, playerName: goal.scorerName,
      label: goal.isOwnGoal ? "Own goal" : goal.isPenalty ? "Penalty goal" : "Goal",
      kind: goal.isOwnGoal ? "own_goal" : "goal",
      assistId: goal.isOwnGoal ? null : goal.assistId,
      assistName: goal.isOwnGoal ? null : goal.assistName,
      recordedAt: goal.recordedAt ?? null,
    };
  });
  return putInOrder([
    ...goals,
    ...(match.season >= 3 ? match.saveEvents ?? [] : []).map((save): RawEvent => ({ ...save, id: `save-${save.id}`, kind: "save", label: "Save" })),
    ...match.cards.map((card): RawEvent => ({
      ...card, id: `card-${card.id}`, kind: card.cardType,
      label: card.cardType === "yellow" ? "Yellow card" : card.cardType === "red" ? "Red card" : "Second yellow · red card",
    })),
    ...match.penaltyEvents.map((event): RawEvent => ({
      ...event, id: `penalty-${event.id}`, kind: event.eventType,
      label: PENALTY_EVENT_LABELS[event.eventType],
    })),
    ...(match.substitutions ?? []).map((sub): RawEvent => ({
      id: `sub-${sub.id}`, minute: sub.minute, recordedAt: sub.recordedAt ?? null, side: sub.side, kind: "substitution",
      playerId: sub.playerInId, playerName: sub.playerInName, label: `Substitution · ${sub.playerOutName} off`,
    })),
  ], match);
}