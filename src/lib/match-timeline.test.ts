import { test } from "node:test";
import assert from "node:assert/strict";
import type { Match } from "./league";
import { hasMatchTimeline, matchTimeline } from "./match-timeline";

test("timeline appears for live matches and live-tracked full-time matches", () => {
  assert.equal(hasMatchTimeline({ status: "completed", livePeriod: "full_time" }), true);
  assert.equal(hasMatchTimeline({ status: "completed", livePeriod: "first" }), false);
  assert.equal(hasMatchTimeline({ status: "live", livePeriod: "second" }), true);
  assert.equal(hasMatchTimeline({ status: "upcoming", livePeriod: "full_time" }), false);
});

const match = {
  homeSlug: "chelsea", awaySlug: "arsenal",
  lineups: [{ playerId: "p1", side: "home", isReplacement: true }],
  goals: [{ id: "g1", minute: 7, scorerId: "p1", scorerName: "Player", isOwnGoal: true, assistId: "p2" }],
  cards: [{ id: "c1", minute: 3, playerId: "p1", side: "home", cardType: "second_yellow_red" }],
  penaltyEvents: [{ id: "e1", minute: null, playerId: "p1", side: "home", eventType: "missed" }],
} as unknown as Match;

test("timeline orders recorded minutes and leaves untimed events last without inventing times", () => {
  assert.deepEqual(matchTimeline(match).map((event) => event.minute), [3, 7, null]);
});

test("own goals appear on the benefiting side and do not display assists", () => {
  const goal = matchTimeline(match).find((event) => event.id === "goal-g1");
  assert.equal(goal?.side, "away");
  assert.equal(goal?.assistId, null);
});

test("timeline retains replacement events and second-yellow dismissals", () => {
  const events = matchTimeline(match);
  assert.equal(events.some((event) => event.playerId === "p1" && event.kind === "own_goal"), true);
  assert.equal(events[0]?.kind, "second_yellow_red");
});

const at = (min: number) => new Date(Date.UTC(2026, 10, 29, 5, min)).toISOString();
const goal = (id: string, minute: number | null, side: "home" | "away", recorded: number, isOwnGoal = false) =>
  ({ id, minute, scorerId: side, scorerName: side, isOwnGoal, recordedAt: at(recorded) });
const game = (goals: ReturnType<typeof goal>[], home: number, away: number, extra: object = {}) => ({
  homeSlug: "juventus", awaySlug: "chelsea", status: "completed", homeGoals: home, awayGoals: away, extraTimeFirst: 6,
  lineups: [{ playerId: "home", side: "home" }, { playerId: "away", side: "away" }],
  goals, cards: [], penaltyEvents: [], ...extra,
}) as unknown as Match;
const shown = (m: Match) => matchTimeline(m).map((e) => `${e.time} ${e.score ? `${e.score.home}-${e.score.away}` : "none"}`);

test("each goal shows the score after it, counting own goals for the other side", () => {
  assert.deepEqual(shown(game([goal("a", 4, "away", 4, true), goal("b", 8, "home", 8), goal("c", 9, "away", 9)], 2, 1)), ["4 1-0", "8 2-0", "9 2-1"]);
});

test("first-half stoppage goals stay ahead of second-half goals", () => {
  assert.deepEqual(shown(game([goal("c", 13, "home", 30), goal("a", 6, "away", 6), goal("b", 16, "home", 16)], 2, 1)), ["6 0-1", "10+6 1-1", "13 2-1"]);
});

test("two goals in the same minute keep the order they were recorded in", () => {
  assert.deepEqual(shown(game([goal("b", 5, "home", 6), goal("a", 5, "away", 5)], 1, 1)), ["5 0-1", "5 1-1"]);
});

test("a goal added after the match goes by its minute", () => {
  assert.deepEqual(shown(game([goal("a", 6, "home", 6), goal("b", 22, "home", 34), goal("late", 15, "away", 60)], 2, 1)), ["6 1-0", "15 1-1", "22 2-1"]);
});

test("no running score when the order or the total is uncertain", () => {
  assert.deepEqual(shown(game([goal("a", 6, "home", 6), goal("b", null, "away", 60)], 1, 1)), ["6 none", "null none"]);
  assert.deepEqual(shown(game([goal("a", 6, "home", 6)], 2, 0)), ["6 none"]);
});

test("a live match shows the score so far, even before added time is set", () => {
  assert.deepEqual(shown(game([goal("a", 17, "home", 17), goal("b", 12, "away", 30)], 0, 0, { status: "live", extraTimeFirst: 0 })), ["10+7 1-0", "12 1-1"]);
});
