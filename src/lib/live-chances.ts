import type { Match } from "./league";
import { ET_HALF_MINUTES, HALF_MINUTES, liveScore, liveSeconds, shootoutState } from "./live-match";
import { matchChances, winShare, type MatchChances } from "./power-rankings";
import { tieState } from "./season-outcomes";

const MATCH = HALF_MINUTES * 2 * 60;
const FULL_EXTRA_TIME = MATCH + ET_HALF_MINUTES * 2 * 60;
/** BFL matches average 13 goals, which is how much the margin can swing by luck in a full match. */
const LUCK = 13;
/** How far a club can turn out better or worse on the day than its rating. Higher makes early goals count for more. */
const ON_THE_DAY = 18;
/** The curve alone gives an even match a 7% draw; this brings it to the preview's 5% at kick-off and fades out by the end. */
const DRAW_AT_KICK_OFF = 0.7;
/** The referee can play on past the added time, so a match is never treated as over before it ends. */
const LEAST_LEFT = 60;
const PENALTY_SCORED = 0.7;
/** Goals a club would lose by over a full match with one player fewer. A red card means playing on short. */
const SHORT_HANDED = 5;
/** A penalty moves the chances this far towards what they would be if it were scored. Set by the league admin. */
const PENALTY_AWARDED = 0.8;
/** If the referee never records how a penalty ended, stop counting it after this long. */
const PENALTY_WAIT_MS = 3 * 60 * 1000;

/** Chance that a bell curve with this middle and variance ends up above a value. */
function above(value: number, middle: number, variance: number) {
  const x = (middle - value) / Math.sqrt(variance);
  const t = 1 / (1 + 0.3275911 * (Math.abs(x) / Math.SQRT2));
  const erf = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp((-x * x) / 2);
  return x >= 0 ? (1 + erf) / 2 : (1 - erf) / 2;
}

const split = (middle: number, variance: number) => {
  const home = above(0.5, middle, variance);
  const away = 1 - above(-0.5, middle, variance);
  return { home, away, draw: 1 - home - away };
};

/** The goal margin a club would be expected to win by, so that the chances match the ones before kick-off. */
function expectedMargin(share: number) {
  let [low, high] = [-40, 40];
  for (let i = 0; i < 40; i++) {
    const middle = (low + high) / 2;
    const { home, away } = split(middle, LUCK + ON_THE_DAY);
    if (home / (home + away) < share) low = middle;
    else high = middle;
  }
  return (low + high) / 2;
}

/** Seconds of football left: the rest of normal time, or of extra time once that has started. */
export function secondsLeft(period: Match["livePeriod"], seconds: number, added: { first: number; second: number }) {
  const half = HALF_MINUTES * 60;
  const etHalf = ET_HALF_MINUTES * 60;
  switch (period) {
    case "first": return half + Math.max(0, half + added.first * 60 - seconds);
    case "half_time": return half;
    case "second": return Math.max(LEAST_LEFT, MATCH + added.second * 60 - seconds);
    case "et_break": return etHalf * 2;
    case "et_first": return etHalf + Math.max(0, MATCH + etHalf - seconds);
    case "et_half_time": return etHalf;
    case "et_second": return Math.max(LEAST_LEFT, FULL_EXTRA_TIME - seconds);
    default: return 0;
  }
}

type Kicks = NonNullable<Match["shootout"]>;

/** The home club's chance in a shootout, playing out every way the remaining kicks can go. */
export function shootoutChance(kicks: Kicks): number {
  const state = shootoutState(kicks);
  if (state.winner) return state.winner === "home" ? 1 : 0;
  if (state.suddenDeath && state.homeKicks.length === state.awayKicks.length) return 0.5;
  const after = (scored: boolean) => shootoutChance([...kicks, { side: state.next, scored } as Kicks[number]]);
  return PENALTY_SCORED * after(true) + (1 - PENALTY_SCORED) * after(false);
}

/** Whole percentages that add up to 100. Nothing reaches 0 or 100 until the match is over. */
function percentages(home: number, draw: number, away: number, canDraw: boolean): MatchChances {
  const d = canDraw ? Math.max(1, Math.min(98, Math.round(draw * 100))) : 0;
  const rest = 100 - d;
  const h = Math.max(1, Math.min(rest - 1, Math.round((rest * home) / Math.max(1e-9, home + away))));
  return { home: h, draw: d, away: rest - h };
}

export type LiveSituation = {
  /** Power Rankings ratings. */
  ratings: { home: number; away: number };
  score: { home: number; away: number };
  /** The home club's lead from the first leg of a two-legged tie. */
  lead: number;
  period: Match["livePeriod"];
  seconds: number;
  added: { first: number; second: number };
  /** False when the tie is settled today by extra time and penalties. */
  canDraw: boolean;
  shootout: Kicks;
  /** Players each club has lost to red cards. */
  sentOff?: { home: number; away: number };
  /** Players on a yellow card who are still on the pitch. */
  booked?: { home: number; away: number };
  /** The club with a penalty that hasn't been taken yet. */
  penalty?: "home" | "away" | null;
};

/** The club waiting to take a penalty: earned, with no goal or miss recorded since. */
export function pendingPenalty(match: Pick<Match, "penaltyEvents" | "goals">, now: number): "home" | "away" | null {
  const when = (item: { recordedAt?: string | null }) => (item.recordedAt ? Date.parse(item.recordedAt) : 0);
  const earned = match.penaltyEvents.filter((e) => e.eventType === "earned").sort((a, b) => when(b) - when(a))[0];
  if (!earned || !when(earned) || now - when(earned) > PENALTY_WAIT_MS) return null;
  const settled = [...match.goals, ...match.penaltyEvents.filter((e) => e.eventType === "missed")].some((item) => when(item) > when(earned));
  return settled ? null : earned.side;
}

/** Players sent off and players on a yellow, per club. A second yellow counts as sent off only. */
export function cardCounts(cards: Match["cards"]) {
  const count = (side: "home" | "away") => {
    const own = cards.filter((c) => c.side === side);
    const off = new Set(own.filter((c) => c.cardType !== "yellow").map((c) => c.playerId));
    return { off: off.size, booked: new Set(own.filter((c) => !off.has(c.playerId)).map((c) => c.playerId)).size };
  };
  const [home, away] = [count("home"), count("away")];
  return { sentOff: { home: home.off, away: away.off }, booked: { home: home.booked, away: away.booked } };
}

/** Each yellow card takes 1 to 2 points from a club and gives them to the other: 2 at kick-off, down to 1 at the end. */
function afterBookings(chances: MatchChances, booked: { home: number; away: number }, left: number): MatchChances {
  const points = Math.round((booked.away - booked.home) * (1 + Math.min(1, left)));
  const home = Math.max(1, Math.min(99 - chances.draw, chances.home + points));
  return { home, draw: chances.draw, away: 100 - chances.draw - home };
}

/** Each club's chance at this moment, with a penalty about to be taken counted as most of a goal. */
export function liveChances(now: LiveSituation): MatchChances {
  const base = openPlayChances(now);
  if (!now.penalty || now.period === "penalties") return base;
  const scored = openPlayChances({ ...now, score: { ...now.score, [now.penalty]: now.score[now.penalty] + 1 } });
  const towards = (key: keyof MatchChances) => Math.round(base[key] + PENALTY_AWARDED * (scored[key] - base[key]));
  const draw = towards("draw");
  const home = Math.max(1, Math.min(99 - draw, towards("home")));
  return { home, draw, away: 100 - draw - home };
}

/**
 * Each club's chance at this moment, from the ratings, score and time left. Goals count twice over: for the
 * lead itself, and as a sign of who is better on the day, which matters more the longer it has been going on.
 */
function openPlayChances(now: LiveSituation): MatchChances {
  const goals = now.score.home - now.score.away;
  if (now.seconds === 0 && goals === 0 && now.lead === 0 && now.period === "first") return matchChances(now.ratings.home, now.ratings.away, now.canDraw);
  if (now.period === "penalties") {
    const home = shootoutChance(now.shootout);
    return percentages(home, 0, 1 - home, false);
  }
  const share = winShare(now.ratings.home, now.ratings.away);
  const played = now.seconds / MATCH;
  const left = secondsLeft(now.period, now.seconds, now.added) / MATCH;
  // Start from the ratings, then learn from the match so far.
  const certainty = 1 / ON_THE_DAY + played / LUCK;
  const missing = (now.sentOff?.away ?? 0) - (now.sentOff?.home ?? 0);
  const pace = (expectedMargin(share) / ON_THE_DAY + goals / LUCK) / certainty + SHORT_HANDED * missing;
  const curve = split(goals + now.lead + pace * left, left * left / certainty + LUCK * left);
  const { home, away } = curve;
  const draw = curve.draw * (DRAW_AT_KICK_OFF + (1 - DRAW_AT_KICK_OFF) * Math.min(1, played));
  const booked = now.booked ?? { home: 0, away: 0 };
  if (now.canDraw) return afterBookings(percentages(home, draw, away, true), booked, left);
  const level = curve.draw;
  // Level after normal time: the better club keeps some of its edge in extra time, and penalties are close to even.
  const edge = now.period.startsWith("et") ? 0.5 : 0.5 + (share - 0.5) * 0.6;
  return afterBookings(percentages(home + level * edge, 0, away + level * (1 - edge), false), booked, left);
}

/** A match's chances right now, and at kick-off. A second leg is about the tie, a first leg can end level, and any other playoff is settled on the day. */
export function chancesNow(match: Match, ratings: { home: number; away: number }, all: Match[], now: number) {
  const tie = tieState(match, { home: 0, away: 0 }, all);
  const lead = tie.total ? tie.total.home - tie.total.away : 0;
  const canDraw = !match.round || tie.leg === 1 || tie.waitingForFirstLeg;
  const before: LiveSituation = { ratings, score: { home: 0, away: 0 }, lead, period: "first", seconds: 0, added: { first: 0, second: 0 }, canDraw, shootout: [] };
  const start = liveChances(before);
  const live = match.status === "live";
  const penalty = live ? pendingPenalty(match, now) : null;
  const current = live ? liveChances({
    ...before, score: liveScore(match), period: match.livePeriod, seconds: liveSeconds(match.livePeriod, match.periodStartedAt, now),
    added: { first: match.extraTimeFirst ?? 0, second: match.extraTimeSecond ?? 0 }, shootout: match.shootout ?? [],
    ...cardCounts(match.cards), penalty,
  }) : start;
  return { start, current, penalty, canDraw, secondLeg: tie.total !== null };
}
