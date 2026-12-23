import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { tieState } from "./season-outcomes";
import type { Match } from "./league";

const m = (id: string, date: string, homeSlug: string, awaySlug: string, status: string, homeGoals: number | null, awayGoals: number | null, round: string | null = "Semi-Final") =>
  ({ id, date, homeSlug, awaySlug, status, homeGoals, awayGoals, round, season: 3 }) as unknown as Match;
const first = m("one", "2027-02-01", "a", "b", "completed", 2, 1);
const second = m("two", "2027-02-02", "b", "a", "live", 0, 0);
const all = [first, second];

describe("going to extra time", () => {
  it("uses the total in a second leg: 2–1 on the night, 3–3 overall", () => {
    assert.deepEqual(tieState(second, { home: 2, away: 1 }, all), { level: true, total: { home: 3, away: 3 }, leg: 2, waitingForFirstLeg: false });
  });
  it("does not go to extra time when the match is level but the total isn't", () => {
    const state = tieState(second, { home: 1, away: 1 }, all);
    assert.deepEqual([state.level, state.total], [false, { home: 2, away: 3 }]);
  });
  it("never goes to extra time in a first leg", () => {
    assert.equal(tieState({ ...first, status: "live" }, { home: 1, away: 1 }, all).level, false);
  });
  it("waits when the first leg has no result", () => {
    const open = m("one", "2027-02-01", "a", "b", "upcoming", null, null);
    assert.deepEqual([tieState(second, { home: 1, away: 1 }, [open, second])].map((s) => [s.level, s.waitingForFirstLeg]), [[false, true]]);
  });
  it("uses the match itself in a one-match tie, and never in the league", () => {
    const final = m("f", "2027-02-05", "a", "b", "live", 0, 0, "Final");
    assert.equal(tieState(final, { home: 1, away: 1 }, [final]).level, true);
    assert.equal(tieState(final, { home: 2, away: 1 }, [final]).level, false);
    const league = m("l", "2027-01-05", "a", "b", "live", 0, 0, null);
    assert.equal(tieState(league, { home: 1, away: 1 }, [league]).level, false);
  });
});
