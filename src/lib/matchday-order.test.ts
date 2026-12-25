import { test } from "node:test";
import assert from "node:assert/strict";
import { matchdayPlace, swipeDirection } from "./matchday-order";

const m = (id: string, date: string, matchday = 1, round: string | null = null, season = 3) => ({ id, date, matchday, round, season });
const all = [m("late", "2027-01-02T12:00Z"), m("early", "2027-01-02T09:00Z"), m("mid", "2027-01-02T10:00Z"), m("md2", "2027-01-09T09:00Z", 2), m("final", "2027-03-01T09:00Z", 1, "Final"), m("s2", "2026-01-02T09:00Z", 1, null, 2)];

test("matches of a matchday follow kick-off order and stop at each end", () => {
  const mid = matchdayPlace(all[2]!, all);
  assert.deepEqual([mid.previous?.id, mid.next?.id, mid.place, mid.total], ["early", "late", 2, 3]);
  assert.equal(matchdayPlace(all[1]!, all).previous, null);
  assert.equal(matchdayPlace(all[0]!, all).next, null);
  assert.equal(matchdayPlace(all[4]!, all).total, 1);
});

test("only a quick sideways swipe away from the screen edge counts", () => {
  const from = { x: 200, y: 300, time: 0 };
  assert.equal(swipeDirection(from, { x: 90, y: 310, time: 200 }, 390), "next");
  assert.equal(swipeDirection(from, { x: 310, y: 290, time: 200 }, 390), "previous");
  assert.equal(swipeDirection(from, { x: 180, y: 300, time: 100 }, 390), null);
  assert.equal(swipeDirection(from, { x: 110, y: 200, time: 200 }, 390), null);
  assert.equal(swipeDirection(from, { x: 90, y: 300, time: 1500 }, 390), null);
  assert.equal(swipeDirection({ ...from, x: 10 }, { x: 150, y: 300, time: 200 }, 390), null);
});
