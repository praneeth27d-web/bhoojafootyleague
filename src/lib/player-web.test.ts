import { test } from "node:test";
import assert from "node:assert/strict";
import type { Match } from "./league";
import { playerWebs, websToCompare, type PlayerWeb } from "./player-web";

const p = (id: string, position = "CM", warnings = 0, matchesBanned = 0) => ({ id, slug: id, position, warnings, matchesBanned });
const line = (playerId: string, positionIndex: number, extra: object = {}) => ({ playerId, side: "home", role: "starter", positionIndex, played: true, isReplacement: false, ...extra });
const game = (lineups: object[], extra: object = {}): Match => ({ season: 3, status: "completed", homeGoals: 5, awayGoals: 2, lineups, goals: [], cards: [], penaltyEvents: [], potmId: null, ...extra }) as unknown as Match;
const goal = (scorerId: string, isPenalty = false) => ({ scorerId, assistId: null, isPenalty, isOwnGoal: false });
const times = (n: number, make: () => Match) => Array.from({ length: n }, make);
const score = (webs: ReturnType<typeof playerWebs>, key: string, index = 0) => webs[index]!.corners!.find((c) => c.key === key)!.score;

test("a web needs three games, and only the listed position's corners", () => {
  assert.equal(playerWebs("a", [p("a")], times(2, () => game([line("a", 1)])))[0]!.corners, null);
  const keys = (position: string) => playerWebs("a", [p("a", position)], times(3, () => game([line("a", position === "GK" ? 0 : 1)])))[0]!.corners!.map((c) => c.key);
  assert.deepEqual(keys("ST"), ["ga", "earned", "conversion", "potm", "discipline", "defence"]);
  assert.deepEqual(keys("CB"), ["ga", "potm", "givenAway", "discipline", "defence"]);
  assert.deepEqual(keys("LB"), keys("ST"));
  assert.deepEqual(keys("RB"), keys("ST"));
  assert.deepEqual(keys("GK"), ["assists", "saves", "penaltySaves", "givenAway", "discipline", "defence"]);
});

test("three games in goal add a second web, each counting only its own games", () => {
  const matches = [...times(3, () => game([line("a", 0), line("b", 1)], { awayGoals: 9 })), ...times(3, () => game([line("a", 1), line("b", 2)], { goals: [goal("a")] }))];
  const webs = playerWebs("a", [p("a", "CDM"), p("b")], matches);
  assert.deepEqual(webs.map((w) => [w.role, w.games]), [["outfield", 3], ["keeper", 3]]);
  assert.match(webs[0]!.corners!.find((c) => c.key === "ga")!.detail, /^1\.0 G\/A/);
  assert.match(webs[1]!.corners!.find((c) => c.key === "defence")!.detail, /^9\.0 goals conceded/);
  assert.equal(playerWebs("a", [p("a", "CDM"), p("b")], matches.slice(1)).length, 1);
});

test("saves count as keeping goal, even for a player who didn't start there", () => {
  const matches = times(3, () => game([line("a", 2, { saves: 4 })]));
  const webs = playerWebs("a", [p("a")], matches);
  assert.deepEqual(webs.map((w) => w.role), ["outfield", "keeper"]);
  assert.match(webs[1]!.corners!.find((c) => c.key === "saves")!.detail, /^4\.0 saves/);
});

test("no penalties taken leaves the corner out of the average", () => {
  const web = playerWebs("a", [p("a")], times(3, () => game([line("a", 1)])))[0]!;
  const scores = web.corners!.filter((c) => c.key !== "conversion").map((c) => c.score!);
  assert.equal(web.corners!.find((c) => c.key === "conversion")!.score, null);
  assert.equal(web.average, Math.round(scores.reduce((a, b) => a + b, 0) / scores.length));
});

test("warnings and bans pull discipline down", () => {
  const matches = times(3, () => game([line("a", 1), line("b", 2)], { cards: [{ playerId: "b", cardType: "yellow" }] }));
  assert.equal(score(playerWebs("a", [p("a"), p("b")], matches), "discipline"), 100);
  const banned = playerWebs("a", [p("a", "RW", 1, 2), p("b")], matches);
  assert.equal(score(banned, "discipline"), 0);
  assert.match(banned[0]!.corners!.find((c) => c.key === "discipline")!.detail, /^2\.3 card points/);
});

test("giving away fewer penalties scores higher, and a keeper's penalty saves are a real percentage", () => {
  const conceded = { playerId: "b", eventType: "conceded" };
  const penalty = { ...goal("z", true), recordedAt: null };
  const matches = times(3, () => game([line("a", 1), line("b", 2), line("k", 0), line("z", 1, { side: "away" })], { penaltyEvents: [conceded, { playerId: "k", eventType: "saved" }], goals: [penalty] }));
  const players = [p("a", "CB"), p("b", "CB"), p("k", "GK"), p("z", "ST")];
  assert.equal(score(playerWebs("a", players, matches), "givenAway"), 100);
  assert.equal(score(playerWebs("b", players, matches), "givenAway"), 0);
  assert.equal(score(playerWebs("k", players, matches), "penaltySaves"), 50);
  assert.equal(score(playerWebs("k", players, matches), "givenAway"), 100);
  const old = matches.map((m) => ({ ...m, season: 2 }));
  assert.equal(score(playerWebs("a", players, old), "givenAway"), null);
  assert.equal(playerWebs("k", players, old)[0]!.corners!.find((c) => c.key === "penaltySaves")!.missing, "Not recorded");
});

test("comparing picks the web that matches the others", () => {
  const web = (role: "keeper" | "outfield", keys: string[]) => ({ role, games: 3, average: 50, corners: keys.map((key) => ({ key })) }) as unknown as PlayerWeb;
  const out = web("outfield", ["ga", "defence"]);
  const gk = web("keeper", ["saves", "defence"]);
  assert.deepEqual(websToCompare([[out, gk], [gk]], []).map((w) => w!.role), ["keeper", "keeper"]);
  assert.deepEqual(websToCompare([[out, gk], [out]], []).map((w) => w!.role), ["outfield", "outfield"]);
  assert.deepEqual(websToCompare([[out, gk], [out, gk]], []).map((w) => w!.role), ["outfield", "outfield"]);
  assert.deepEqual(websToCompare([[out, gk], [gk]], ["outfield"]).map((w) => w!.role), ["outfield", "keeper"]);
  assert.deepEqual(websToCompare([[], [gk]], []), [null, gk]);
});
