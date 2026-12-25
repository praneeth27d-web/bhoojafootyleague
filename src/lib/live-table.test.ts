import { test } from "node:test";
import assert from "node:assert/strict";
import { liveTable } from "./live-table";
import type { Match } from "./league";

const teams = ["a", "b", "c", "d"].map((slug) => ({ slug, name: slug, short: slug }));
const match = (id: string, homeSlug: string, awaySlug: string, status: string, h: number, a: number) => ({
  id, homeSlug, awaySlug, status, homeGoals: status === "completed" ? h : null, awayGoals: status === "completed" ? a : null,
  lineups: [{ playerId: `${homeSlug}1`, side: "home" }, { playerId: `${awaySlug}1`, side: "away" }],
  goals: status === "live" ? [...Array(h).fill({ scorerId: `${homeSlug}1` }), ...Array(a).fill({ scorerId: `${awaySlug}1` })] : [],
}) as unknown as Match;

test("no live match means the normal table", () => {
  assert.equal(liveTable([match("1", "a", "b", "completed", 2, 1), match("2", "c", "d", "upcoming", 0, 0)], teams), null);
});

test("live scores count, with places gained and the score from each club's side", () => {
  const rows = liveTable([match("1", "a", "b", "completed", 2, 1), match("2", "c", "d", "live", 5, 0)], teams)!;
  assert.deepEqual(rows.map((r) => [r.team.slug, r.points, r.change]), [["c", 3, 1], ["a", 3, -1], ["b", 0, 1], ["d", 0, -1]]);
  assert.deepEqual(rows[0]!.playing, { matchId: "2", opponent: "d", goalsFor: 5, goalsAgainst: 0 });
  assert.deepEqual(rows[3]!.playing, { matchId: "2", opponent: "c", goalsFor: 0, goalsAgainst: 5 });
  assert.equal(rows[1]!.playing, null);
});

test("a goalless live match is a point each, and the first matchday shows no places gained", () => {
  const rows = liveTable([match("1", "c", "d", "live", 0, 0)], teams)!;
  assert.deepEqual(rows.map((r) => [r.team.slug, r.points, r.change]), [["c", 1, 0], ["d", 1, 0], ["a", 0, 0], ["b", 0, 0]]);
});
