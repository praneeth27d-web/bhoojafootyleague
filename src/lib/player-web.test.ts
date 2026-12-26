import { test } from "node:test";
import assert from "node:assert/strict";
import type { Match } from "./league";
import { playerWebs } from "./player-web";

const p = (id: string, position = "CM", warnings = 0, matchesBanned = 0) => ({ id, slug: id, position, warnings, matchesBanned });
const line = (playerId: string, positionIndex: number, extra: object = {}) => ({ playerId, side: "home", role: "starter", positionIndex, played: true, isReplacement: false, ...extra });
const game = (lineups: object[], extra: object = {}): Match => ({ status: "completed", homeGoals: 5, awayGoals: 2, lineups, goals: [], cards: [], penaltyEvents: [], potmId: null, ...extra }) as unknown as Match;
const goal = (scorerId: string, isPenalty = false) => ({ scorerId, assistId: null, isPenalty, isOwnGoal: false });
const times = (n: number, make: () => Match) => Array.from({ length: n }, make);
const score = (webs: ReturnType<typeof playerWebs>, key: string, index = 0) => webs[index]!.corners!.find((c) => c.key === key)!.score;

test("a web needs three games, and only the listed position's corners", () => {
  assert.equal(playerWebs("a", [p("a")], times(2, () => game([line("a", 1)])), 3)[0]!.corners, null);
  const keys = (position: string) => playerWebs("a", [p("a", position)], times(3, () => game([line("a", position === "GK" ? 0 : 1)])), 3)[0]!.corners!.map((c) => c.key);
  assert.deepEqual(keys("ST"), ["ga", "earned", "conversion", "potm", "discipline", "defence"]);
  assert.deepEqual(keys("LB"), ["ga", "potm", "discipline", "defence"]);
  assert.deepEqual(keys("GK"), ["assists", "saves", "discipline", "defence"]);
});

test("three games in goal add a second web, each counting only its own games", () => {
  const matches = [...times(3, () => game([line("a", 0), line("b", 1)], { awayGoals: 9 })), ...times(3, () => game([line("a", 1), line("b", 2)], { goals: [goal("a")] }))];
  const webs = playerWebs("a", [p("a", "CDM"), p("b")], matches, 3);
  assert.deepEqual(webs.map((w) => [w.role, w.games]), [["outfield", 3], ["keeper", 3]]);
  assert.match(webs[0]!.corners!.find((c) => c.key === "ga")!.detail, /^1\.0 G\/A/);
  assert.match(webs[1]!.corners!.find((c) => c.key === "defence")!.detail, /^9\.0 goals conceded/);
  assert.equal(playerWebs("a", [p("a", "CDM"), p("b")], matches.slice(1), 3).length, 1);
});

test("saves count as keeping goal, even for a player who didn't start there", () => {
  const matches = times(3, () => game([line("a", 2, { saves: 4 })]));
  const webs = playerWebs("a", [p("a")], matches, 3);
  assert.deepEqual(webs.map((w) => w.role), ["outfield", "keeper"]);
  assert.match(webs[1]!.corners!.find((c) => c.key === "saves")!.detail, /^4\.0 saves/);
});

test("no penalties taken leaves the corner out of the average", () => {
  const web = playerWebs("a", [p("a")], times(3, () => game([line("a", 1)])), 3)[0]!;
  const scores = web.corners!.filter((c) => c.key !== "conversion").map((c) => c.score!);
  assert.equal(web.corners!.find((c) => c.key === "conversion")!.score, null);
  assert.equal(web.average, Math.round(scores.reduce((a, b) => a + b, 0) / scores.length));
});

test("Season 2 warnings and bans stay in Season 2", () => {
  const matches = times(3, () => game([line("rishik", 1), line("b", 2, {})], { cards: [{ playerId: "b", cardType: "yellow" }] }));
  const players = (warnings: number) => [p("rishik", "RW", warnings, 2), p("b")];
  assert.equal(score(playerWebs("rishik", players(1), matches, 2), "discipline"), 0);
  assert.equal(score(playerWebs("rishik", players(1), matches, 3), "discipline"), 100);
  assert.ok(score(playerWebs("rishik", players(2), matches, 3), "discipline")! <= 100);
  assert.match(playerWebs("rishik", players(2), matches, 3)[0]!.corners!.find((c) => c.key === "discipline")!.detail, /^0\.33 card points/);
});
