import { test } from "node:test";
import assert from "node:assert/strict";
import { awardRace, raceStages, type RacePlayer } from "./award-race";
import type { Match } from "./league";

const p = (id: string, teamSlug = "a"): RacePlayer => ({ id, name: id, slug: id, teamSlug });
const goal = (scorerId: string, assistId: string | null = null, isOwnGoal = false) => ({ scorerId, assistId, isOwnGoal });
const match = (matchday: number, goals: ReturnType<typeof goal>[], extra: object = {}): Match => ({ id: `${matchday}${Math.random()}`, matchday, round: null, status: "completed", date: `2027-01-0${matchday}T06:30:00Z`, homeSlug: "a", awaySlug: "b", goals, lineups: [], potmId: null, ...extra }) as unknown as Match;

test("adds up goals matchday by matchday, with gaps and places gained", () => {
  const matches = [match(1, [goal("x"), goal("x"), goal("y")]), match(2, [goal("y"), goal("y"), goal("y")]), match(3, [], { status: "upcoming" })];
  const [first, second] = awardRace("boot", [p("x"), p("y", "b"), p("z")], matches);
  assert.deepEqual([first!.player.id, first!.value, first!.change, first!.history, first!.left], ["y", 4, 1, [0, 1, 4], 1]);
  assert.deepEqual([second!.player.id, second!.behind, second!.change], ["x", 2, -1]);
});

test("own goals and replacement games never count", () => {
  const matches = [match(1, [goal("x", null, true), goal("y")], { lineups: [{ playerId: "y", isReplacement: true }], potmId: "y" })];
  assert.equal(awardRace("tournament", [p("x"), p("y")], matches).length, 0);
});

test("level players share a place, except for Player of the Tournament", () => {
  const matches = [match(1, [goal("x"), goal("x"), goal("x"), goal("y")]), match(2, [goal("y"), goal("y")]), match(3, [], { potmId: "z" })];
  const players = [p("x"), p("y"), p("z")];
  assert.deepEqual(awardRace("boot", players, matches).map((c) => c.place), [1, 1]);
  assert.deepEqual(awardRace("tournament", players, matches).map((c) => [c.player.id, c.place]), [["z", 1], ["x", 2], ["y", 2]]);
});

test("playoff rounds come after every matchday", () => {
  const final = match(1, [], { round: "Final", date: "2027-02-02T00:00:00Z" });
  const semi = match(1, [], { round: "Semi-Final", date: "2027-02-01T00:00:00Z" });
  assert.deepEqual(raceStages([final, match(2, []), semi, match(1, [])]).map((s) => s.label), ["Matchday 1", "Matchday 2", "Semi-Final", "Final"]);
});
