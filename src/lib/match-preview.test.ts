import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { clubPreview, playersToWatch, previewMatches, recentStats } from "./match-preview";
import type { Match, Player } from "./league";

const p = (id: string, marketValue = "₹30cr") => ({ id, name: id, slug: id, marketValue }) as Player;
const m = (season: number, day: number, home: string, away: string, hg: number, ag: number, extra: Partial<Match> = {}) => ({
  id: `${season}-${day}-${home}`, season, date: `${2024 + season}-01-${String(day).padStart(2, "0")}T10:00:00Z`, status: "completed", homeSlug: home, awaySlug: away, homeGoals: hg, awayGoals: ag, goals: [], lineups: [], ...extra,
}) as unknown as Match;
const scored = (id: string, n: number, extra: Partial<Match> = {}): Partial<Match> => ({
  goals: Array.from({ length: n }, () => ({ scorerId: id, assistId: null, isOwnGoal: false })),
  lineups: [{ playerId: id, side: "home", played: true, isReplacement: false }], ...extra,
}) as unknown as Partial<Match>;

describe("match preview", () => {
  it("rolls the last five matches from last season into this one", () => {
    const old = [1, 2, 3, 4, 5].map((d) => m(2, d, "a", "b", d, 0));
    const recent = previewMatches([m(1, 1, "a", "b", 99, 0), ...old, m(3, 1, "a", "b", 10, 0), m(3, 2, "a", "b", 0, 0, { status: "upcoming" })], 3);
    assert.deepEqual(clubPreview("a", [], recent).recent.map((x) => x.homeGoals), [10, 5, 4, 3, 2]);
  });
  it("averages the last five matches from either side", () => {
    const all = [m(2, 1, "a", "b", 50, 50), ...[2, 3, 4, 5].map((d) => m(2, d, "a", "b", 2, 1)), m(3, 1, "b", "a", 0, 7)];
    const c = clubPreview("a", [p("x", "₹40cr"), p("y", "₹20cr")], all);
    assert.deepEqual([c.recent.length, c.scored, c.conceded, c.squadValue], [5, 3, 0.8, 600_000_000]);
    assert.deepEqual([clubPreview("new", [], all).scored, clubPreview("new", [], all).recent.length], [null, 0]);
  });
  it("counts goals from a player's last five matches, skipping results with no scorers recorded", () => {
    const all = [m(2, 1, "a", "b", 9, 0, scored("x", 9)), ...[2, 3, 4, 5].map((d) => m(2, d, "a", "b", 1, 0, scored("x", 1))), m(3, 1, "a", "b", 2, 0, scored("x", 2, { potmId: "x" })),
      m(3, 2, "a", "b", 6, 17, scored("x", 0))];
    assert.deepEqual(recentStats("x", all), { played: 5, goals: 6, assists: 0, potm: 1 });
  });
  it("ignores replacement appearances", () => {
    const all = [m(3, 1, "a", "b", 3, 0, scored("x", 3, { lineups: [{ playerId: "x", side: "home", played: true, isReplacement: true }] as unknown as Match["lineups"] }))];
    assert.equal(recentStats("x", all).played, 0);
  });
  it("picks players in form first, then the most valuable", () => {
    const all = [m(3, 1, "a", "b", 3, 0, scored("form", 3))];
    assert.deepEqual(playersToWatch([p("cheap", "₹10cr"), p("star", "₹90cr"), p("form", "₹5cr")], all).map((w) => w.player.id), ["form", "star"]);
    assert.deepEqual(playersToWatch([], all), []);
  });
});
