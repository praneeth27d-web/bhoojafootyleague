import { test } from "node:test";
import assert from "node:assert/strict";
import { cardCounts, liveChances, pendingPenalty, secondsLeft, shootoutChance, type LiveSituation } from "./live-chances";
import { matchChances } from "./power-rankings";

const at = (extra: Partial<LiveSituation> = {}) => liveChances({ ratings: { home: 60, away: 60 }, score: { home: 0, away: 0 }, lead: 0, period: "first", seconds: 0, added: { first: 0, second: 0 }, canDraw: true, shootout: [], ...extra });
const score = (home: number, away: number) => ({ home, away });
const kick = (side: "home" | "away", scored: boolean) => ({ side, scored }) as never;

test("kick-off shows the same chances as the preview, and nothing jumps in the first second", () => {
  for (const [home, away] of [[60, 60], [86, 56], [34, 74]] as const) {
    const start = at({ ratings: { home, away } });
    const next = at({ ratings: { home, away }, seconds: 1 });
    assert.deepEqual(start, matchChances(home, away, true));
    for (const k of ["home", "draw", "away"] as const) assert.ok(Math.abs(start[k] - next[k]) <= 1, `${home} ${away} ${k} ${start[k]} ${next[k]}`);
  }
});

test("a goal helps, helps more later on, and percentages always add up", () => {
  const early = at({ score: score(1, 0), seconds: 60 });
  const late = at({ score: score(1, 0), seconds: 1140, period: "second" });
  assert.ok(early.home > at().home && late.home > early.home);
  for (const c of [early, late, at({ score: score(12, 0), seconds: 1199, period: "second" })]) {
    assert.equal(c.home + c.draw + c.away, 100);
    assert.ok(c.home >= 1 && c.draw >= 1 && c.away >= 1);
  }
});

test("a level league match drifts towards a draw, a playoff never shows one", () => {
  assert.ok(at({ seconds: 1190, period: "second" }).draw > 40);
  const final = at({ seconds: 1190, period: "second", canDraw: false, ratings: { home: 80, away: 50 } });
  assert.equal(final.draw, 0);
  assert.ok(final.home > 50);
});

test("a first-leg lead counts in the second leg", () => {
  assert.ok(at({ lead: 4, canDraw: false }).home > 60);
  assert.ok(at({ lead: -4, canDraw: false, score: score(5, 0), seconds: 1100, period: "second" }).home > 50);
});

test("time left includes added time and never runs out before the referee ends it", () => {
  assert.equal(secondsLeft("first", 0, { first: 2, second: 0 }), 1320);
  assert.equal(secondsLeft("second", 1200, { first: 0, second: 3 }), 180);
  assert.equal(secondsLeft("second", 1900, { first: 0, second: 0 }), 60);
  assert.equal(secondsLeft("et_first", 1200, { first: 0, second: 0 }), 600);
});

test("shootouts follow the kicks", () => {
  assert.ok(Math.abs(shootoutChance([]) - 0.5) < 0.001);
  assert.ok(shootoutChance([kick("home", true), kick("away", false)]) > 0.7);
  assert.equal(shootoutChance([kick("home", true), kick("away", false), kick("home", true), kick("away", false)]), 1);
});

test("a red card hurts the club that is short, more with longer to play", () => {
  const early = at({ seconds: 300, sentOff: { home: 1, away: 0 } });
  const late = at({ seconds: 1100, period: "second", sentOff: { home: 1, away: 0 } });
  assert.ok(early.home < at({ seconds: 300 }).home - 10);
  assert.ok(early.home < late.home);
  assert.deepEqual(at({ seconds: 300, sentOff: { home: 1, away: 1 } }), at({ seconds: 300 }));
});

test("a penalty moves the chances 80% of the way to a goal", () => {
  for (const seconds of [60, 600, 1100]) {
    const now = { seconds, period: seconds > 600 ? "second" as const : "first" as const };
    const base = at(now);
    const scored = at({ ...now, score: score(1, 0) });
    const awarded = at({ ...now, penalty: "home" });
    assert.ok(Math.abs(awarded.home - (base.home + 0.8 * (scored.home - base.home))) <= 1);
    assert.equal(awarded.home + awarded.draw + awarded.away, 100);
  }
});

test("a penalty waits for a goal or a miss, then stops counting", () => {
  const t = (s: number) => new Date(Date.UTC(2027, 0, 2, 5, 0, s)).toISOString();
  const now = Date.parse(t(40));
  const earned = { eventType: "earned", side: "away", recordedAt: t(10) } as never;
  const missed = { eventType: "missed", side: "away", recordedAt: t(30) } as never;
  const goal = (s: number) => ({ recordedAt: t(s) }) as never;
  assert.equal(pendingPenalty({ penaltyEvents: [earned], goals: [goal(5)] }, now), "away");
  assert.equal(pendingPenalty({ penaltyEvents: [earned, missed], goals: [] }, now), null);
  assert.equal(pendingPenalty({ penaltyEvents: [earned], goals: [goal(30)] }, now), null);
  assert.equal(pendingPenalty({ penaltyEvents: [earned], goals: [] }, now + 200_000), null);
  assert.equal(pendingPenalty({ penaltyEvents: [], goals: [] }, now), null);
});

test("a yellow card costs 1 to 2 points, and a second yellow counts only as a red", () => {
  for (const [seconds, period] of [[60, "first"], [600, "half_time"], [1150, "second"]] as const) {
    const lost = at({ seconds, period }).home - at({ seconds, period, booked: { home: 1, away: 0 } }).home;
    assert.ok(lost >= 1 && lost <= 2, String(lost));
  }
  assert.deepEqual(at({ seconds: 300, booked: { home: 1, away: 1 } }), at({ seconds: 300 }));
  const card = (playerId: string, side: string, cardType: string) => ({ playerId, side, cardType }) as never;
  assert.deepEqual(cardCounts([card("x", "home", "yellow"), card("x", "home", "second_yellow_red"), card("y", "home", "yellow"), card("z", "away", "red")]), { sentOff: { home: 1, away: 1 }, booked: { home: 1, away: 0 } });
});
