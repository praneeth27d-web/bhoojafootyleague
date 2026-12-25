import { test } from "node:test";
import assert from "node:assert/strict";
import { liveChances, secondsLeft, shootoutChance, type LiveSituation } from "./live-chances";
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
