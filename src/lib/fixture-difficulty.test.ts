import { test } from "node:test";
import assert from "node:assert/strict";
import { fixtureDifficulty, fixturesOutlook } from "./fixture-difficulty";
import { nextMatches } from "./next-match";

test("a match is easy, medium or hard by the chance of winning it", () => {
  assert.deepEqual([0.83, 0.6, 0.59, 0.4, 0.39, 0.17].map(fixtureDifficulty), ["easy", "easy", "medium", "medium", "hard", "hard"]);
});

test("the outlook sums up the run", () => {
  assert.equal(fixturesOutlook(["easy", "easy", "easy"]), "Manageable");
  assert.equal(fixturesOutlook(["easy", "easy", "hard"]), "Manageable");
  assert.equal(fixturesOutlook(["easy", "medium", "hard"]), "Moderate");
  assert.equal(fixturesOutlook(["medium", "medium", "medium"]), "Moderate");
  assert.equal(fixturesOutlook(["hard", "hard", "easy"]), "Moderate");
  assert.equal(fixturesOutlook(["hard", "hard", "medium"]), "Brutal");
  assert.equal(fixturesOutlook(["hard"]), "Brutal");
  assert.equal(fixturesOutlook([]), null);
});

test("the next matches are the club's own unplayed ones, soonest first", () => {
  const m = (id: string, date: string, homeSlug: string, awaySlug: string, status = "upcoming") => ({ id, date, homeSlug, awaySlug, status }) as never;
  const all = [m("late", "2027-01-20", "a", "b"), m("other", "2027-01-01", "c", "b"), m("done", "2026-12-01", "a", "c", "completed"), m("soon", "2027-01-02", "c", "a"), m("mid", "2027-01-09", "a", "c"), m("fourth", "2027-02-01", "a", "b")];
  assert.deepEqual(nextMatches(all, "a", 3).map((x: { id: string }) => x.id), ["soon", "mid", "late"]);
});
