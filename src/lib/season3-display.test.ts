import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { clubMeetings, meetingRecord, type Meeting } from "./head-to-head";
import { hierarchyOrder, moveItem } from "./hierarchy";
import { nextMatch } from "./next-match";

const m = (id: string, season: number, homeSlug: string, awaySlug: string, date: string, score?: [number, number]): Meeting => ({
  id, season, homeSlug, awaySlug, date, status: score ? "completed" : "upcoming", homeGoals: score?.[0] ?? null, awayGoals: score?.[1] ?? null,
});

describe("head to head", () => {
  const fixture = m("now", 3, "chelsea", "juventus", "2027-01-02");
  const all = [
    fixture,
    m("s1", 1, "juventus", "chelsea", "2026-09-10", [2, 1]),
    m("s2", 2, "chelsea", "juventus", "2026-10-10", [3, 0]),
    m("s2-unplayed", 2, "chelsea", "juventus", "2026-11-10"),
    m("later", 3, "juventus", "chelsea", "2027-02-02"),
    m("other", 2, "chelsea", "arsenal", "2026-10-11", [1, 1]),
  ];
  it("includes played matches from every earlier season, newest first", () => {
    const meetings = clubMeetings(fixture, all, true);
    assert.deepEqual(meetings.map((x) => x.id), ["later", "s2", "s1"]);
    assert.deepEqual(meetingRecord(fixture, meetings), { homeWins: 1, draws: 0, awayWins: 1 });
  });
  it("can stay within one season", () => {
    assert.deepEqual(clubMeetings(fixture, all, false).map((x) => x.id), ["later"]);
  });
});

describe("next match", () => {
  it("picks the earliest upcoming match for the club, home or away", () => {
    const list = [m("b", 3, "arsenal", "chelsea", "2027-01-09"), m("a", 3, "chelsea", "juventus", "2027-01-02"), m("done", 3, "chelsea", "arsenal", "2027-01-01", [1, 0])];
    assert.equal(nextMatch(list, "chelsea")?.id, "a");
    assert.equal(nextMatch(list, "arsenal")?.id, "b");
    assert.equal(nextMatch(list, "barcelona"), null);
  });
});

describe("hierarchy", () => {
  const p = (name: string, marketValue: string, extra = {}) => ({ name, marketValue, captain: false, viceCaptain: false, ...extra });
  it("falls back to captain, vice captain, then market value", () => {
    const names = hierarchyOrder([p("Low", "₹10cr"), p("High", "₹50cr"), p("Vice", "₹8cr", { viceCaptain: true }), p("Cap", "₹20cr", { captain: true })]).map((x) => x.name);
    assert.deepEqual(names, ["Cap", "Vice", "High", "Low"]);
  });
  it("puts the saved order first", () => {
    const names = hierarchyOrder([p("Cap", "₹20cr", { captain: true }), p("B", "₹1cr", { squadOrder: 2 }), p("A", "₹1cr", { squadOrder: 1 })]).map((x) => x.name);
    assert.deepEqual(names, ["A", "B", "Cap"]);
  });
  it("moves a player and stops at the ends", () => {
    assert.deepEqual(moveItem(["a", "b", "c"], 2, -1), ["a", "c", "b"]);
    assert.deepEqual(moveItem(["a", "b"], 0, -1), ["a", "b"]);
    assert.deepEqual(moveItem(["a", "b"], 1, 1), ["a", "b"]);
  });
});
