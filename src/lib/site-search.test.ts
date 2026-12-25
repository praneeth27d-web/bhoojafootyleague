import { test } from "node:test";
import assert from "node:assert/strict";
import { latestSeasonFor, searchByName } from "./site-search";

const names = ["Areek", "Rohan", "Jayanth", "Jai", "Real Madrid", "Vinícius"];
const find = (typed: string) => searchByName(names, typed, (n) => [n]);

test("best matches come first, ignoring capitals, accents and extra spaces", () => {
  assert.deepEqual(find("JA"), ["Jai", "Jayanth"]);
  assert.deepEqual(find("  madrid "), ["Real Madrid"]);
  assert.deepEqual(find("vinicius"), ["Vinícius"]);
  assert.deepEqual(find("r"), ["Real Madrid", "Rohan", "Areek"]);
});

test("nothing typed or nothing found gives no results", () => {
  assert.deepEqual(find("  "), []);
  assert.deepEqual(find("zzz"), []);
});

test("short club names are found too", () => {
  assert.deepEqual(searchByName([{ n: "Manchester City", s: "MCI" }], "mci", (c) => [c.n, c.s]).length, 1);
});

test("a player who left is found in their newest season", () => {
  const rosters = [{ season: 2, player_id: "a" }, { season: 2, player_id: "b" }, { season: 3, player_id: "b" }];
  assert.equal(latestSeasonFor({ id: "a" }, rosters, [1, 2, 3]), 2);
  assert.equal(latestSeasonFor({ id: "b" }, rosters, [1, 2, 3]), 3);
  assert.equal(latestSeasonFor({ id: "c", introduced_season: 3 }, rosters, [1, 2, 3]), null);
});
