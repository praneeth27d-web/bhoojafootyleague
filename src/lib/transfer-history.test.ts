import { test } from "node:test";
import assert from "node:assert/strict";
import { moveLabel, transferHistory } from "./transfer-history";

let n = 0;
const move = (player: string, from: string, to: string, day: string, season: number, extra: object = {}) =>
  ({ id: `t${n}`, created_at: String(n++).padStart(4, "0"), player_id: player, from_slug: from, to_slug: to, happened_on: day, season, deal_type: "cash", fee_cr: 5, fee_payer_slug: to, swap_player_id: null, ...extra });
const at = (player: string, season: number, club: string) => ({ player_id: player, season, team_slug: club });
const path = (id: string, moves: ReturnType<typeof move>[], rosters: ReturnType<typeof at>[]) => {
  const { start, steps } = transferHistory(id, moves, rosters);
  return [start && `${start.club} S${start.season}`, ...steps.map((s) => `${s.from}>${s.to} ${moveLabel(s)}`)];
};

test("moves run from the first club to the current one", () => {
  assert.deepEqual(path("a", [move("a", "x", "y", "2026-11-01", 2)], [at("a", 1, "x"), at("a", 2, "y"), at("a", 3, "y")]), ["x S1", "x>y ₹5cr"]);
});

test("same-day moves keep the order they were recorded in", () => {
  assert.deepEqual(path("a", [move("a", "x", "y", "2026-12-04", 3), move("a", "y", "x", "2026-12-04", 3)], [at("a", 3, "x")]), ["x S3", "x>y ₹5cr", "y>x ₹5cr"]);
});

test("a Season 3 club change without a transfer is the rebalance, before or without other moves", () => {
  assert.deepEqual(path("a", [], [at("a", 2, "x"), at("a", 3, "y")]), ["x S2", "x>y Rebalance"]);
  assert.deepEqual(path("a", [move("a", "y", "z", "2026-12-22", 3)], [at("a", 2, "x"), at("a", 3, "z")]), ["x S2", "x>y Rebalance", "y>z ₹5cr"]);
  assert.deepEqual(path("a", [], [at("a", 3, "x"), at("a", 4, "y")]), ["x S3", "x>y Not recorded"]);
});

test("both players in a swap get the move, each with the other's name", () => {
  const swap = [move("a", "x", "y", "2026-11-10", 2, { deal_type: "swap", swap_player_id: "b" })];
  assert.deepEqual(path("b", swap, [at("b", 1, "y"), at("b", 2, "x")]), ["y S1", "y>x Swap"]);
  assert.deepEqual(transferHistory("b", swap, []).steps[0]?.otherWay, ["a"]);
  assert.deepEqual(transferHistory("a", swap, []).steps[0]?.otherWay, ["b"]);
});

test("an old deal shows the players who went the other way", () => {
  const deal = [move("a", "x", "y", "2026-09-14", 2, { deal_type: "legacy", fee_cr: 100 }), move("b", "y", "x", "2026-09-14", 2, { deal_type: "legacy", fee_cr: 0 }), move("c", "y", "x", "2026-09-14", 2, { deal_type: "legacy", fee_cr: 0 })];
  assert.deepEqual(transferHistory("a", deal, []).steps[0]?.otherWay, ["b", "c"]);
  assert.deepEqual(path("b", deal, []), ["y S2", "y>x Exchange"]);
});
