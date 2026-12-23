import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { homeMatches, topThree } from "./home-matches";
import type { Match } from "./league";

const m = (matchday: number, n: number, status: Match["status"] = "upcoming", round: string | null = null) => ({ id: `${round ?? `md${matchday}`}-${n}`, matchday, round, status, date: `2027-01-${String(matchday * 3 + n).padStart(2, "0")}T00:00:00Z` });
const day = (matchday: number, played = 0) => [0, 1, 2].map((n) => m(matchday, n, n < played ? "completed" : "upcoming"));
const ids = (list: { id: string }[]) => list.map((x) => x.id);

describe("home matches", () => {
  it("splits the coming two matchdays when one of the six is done", () => {
    const h = homeMatches([...day(1, 3), ...day(2, 1), ...day(3), ...day(4)], []);
    assert.deepEqual(ids(h.upcoming), ["md2-1", "md2-2", "md3-0", "md3-1", "md3-2"]);
    assert.deepEqual(ids(h.results), ["md2-0"]);
  });
  it("shows the last two matchdays' results when none of the coming ones is done", () => {
    const h = homeMatches([...day(1, 3), ...day(2, 3), ...day(3, 3), ...day(4), ...day(5)], []);
    assert.equal(h.upcoming.length, 6);
    assert.deepEqual(ids(h.results), ["md3-2", "md3-1", "md3-0", "md2-2", "md2-1", "md2-0"]);
  });
  it("has no results before the season starts, and keeps a live match in upcoming", () => {
    const h = homeMatches([m(1, 0, "live"), m(1, 1), ...day(2)], []);
    assert.deepEqual([h.upcoming.length, h.results.length, h.upcoming[0]?.id], [5, 0, "md1-0"]);
  });
  it("keeps a postponed match in view", () => {
    const h = homeMatches([m(1, 0), m(1, 1, "completed"), ...day(2, 3), ...day(3), ...day(4)], []);
    assert.deepEqual(ids(h.upcoming), ["md1-0", "md3-0", "md3-1", "md3-2"]);
  });
  it("shows every playoff match once the league is over", () => {
    const h = homeMatches(day(1, 3), [m(9, 0, "completed", "Semi-Final"), m(9, 1, "upcoming", "Final")]);
    assert.deepEqual([h.stage, ids(h.upcoming), ids(h.results)], ["playoffs", ["Final-1"], ["Semi-Final-0"]]);
  });
});

describe("top three", () => {
  it("shares places and leaves out zeros", () => {
    const top = topThree([{ name: "B", v: 4 }, { name: "A", v: 4 }, { name: "C", v: 1 }, { name: "D", v: 0 }], (p) => p.v);
    assert.deepEqual(top.map((e) => [e.player.name, e.place]), [["A", 1], ["B", 1], ["C", 3]]);
    assert.deepEqual(topThree([{ name: "D", v: 0 }], (p) => p.v), []);
  });
});
