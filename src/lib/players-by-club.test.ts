import { test } from "node:test";
import assert from "node:assert/strict";
import { playersByClub } from "./players-by-club";

const clubs = [{ slug: "b", name: "Bayern" }, { slug: "a", name: "AC Milan" }, { slug: "e", name: "Empty" }];
const p = (name: string, teamSlug: string, inSquad?: boolean) => ({ id: name, name, teamSlug, inSquad });
const players = [p("Zed", "a", true), p("Yan", "b", true), p("Abe", "a"), p("Gone", "a", false), p("Later", "x", true)];
const shape = (keepOrder?: boolean) => playersByClub(players, clubs, (s) => s.toUpperCase(), keepOrder).map((g) => [g.name, ...g.players.map((q) => q.name)]);

test("players are listed under their club, with clubs in the given order and no empty clubs", () => {
  assert.deepEqual(shape(), [["Bayern", "Yan"], ["AC Milan", "Abe", "Zed"], ["X", "Later"], ["No club", "Gone"]]);
});

test("the given order can be kept inside each club, and nobody is lost or listed twice", () => {
  assert.deepEqual(shape(true)[1], ["AC Milan", "Zed", "Abe"]);
  assert.equal(shape(true).flatMap((g) => g.slice(1)).length, players.length);
});
