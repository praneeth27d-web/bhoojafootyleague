import { test } from "node:test";
import assert from "node:assert/strict";
import { debutants } from "./debuts";
import type { Match } from "./league";

const entry = (playerId: string, side: "home" | "away", extra: object = {}) => ({ playerId, side, role: "starter", played: true, isReplacement: false, ...extra });
const match = (id: string, date: string, lineups: object[], extra: object = {}) => ({ id, season: 3, date, status: "completed", homeSlug: "a", awaySlug: "b", lineups, ...extra }) as unknown as Match;
const first = match("1", "2027-01-02", [entry("new", "home"), entry("old", "home"), entry("rep", "away", { isReplacement: true }), entry("bench", "away", { role: "substitute", played: false })]);
const rosters = [{ season: 2, player_id: "old", team_slug: "a" }, { season: 2, player_id: "new", team_slug: "b" }];

test("only a new player's first real appearance for the club is a debut", () => {
  assert.deepEqual([...debutants(first, [first], rosters)], ["new"]);
  const second = match("2", "2027-01-09", [entry("new", "home"), entry("bench", "away"), entry("rep", "away")]);
  assert.deepEqual([...debutants(second, [first, second], rosters)], ["bench", "rep"]);
});

test("a starter named before kick-off counts, a move brings a second debut, and old seasons show none", () => {
  const next = match("3", "2027-01-16", [entry("new", "away", { played: false })], { status: "upcoming" });
  assert.deepEqual([...debutants(next, [first, next], [])], ["new"]);
  assert.equal(debutants({ ...first, season: 2 }, [first], []).size, 0);
});
