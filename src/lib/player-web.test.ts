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

test("a web needs three games, and every outfield position has the same corners", () => {
  assert.equal(playerWebs("a", [p("a")], times(2, () => game([line("a", 1)])))[0]!.corners, null);
  const keys = (position: string) => playerWebs("a", [p("a", position)], times(3, () => game([line("a", position === "GK" ? 0 : 1)])))[0]!.corners!.map((c) => c.key);
  assert.deepEqual(keys("ST"), ["goals", "assists", "ga", "discipline", "penalties", "potm"]);
  assert.deepEqual(keys("CB"), keys("ST"));
  assert.deepEqual(keys("LB"), keys("ST"));
  assert.deepEqual(keys("RB"), keys("ST"));
  assert.deepEqual(keys("GK"), ["saves", "savePercentage", "discipline", "potm", "ga", "defence"]);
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
  assert.match(webs[1]!.corners!.find((c) => c.key === "saves")!.detail, /^12 saves/);
});

test("the penalties corner averages earned, conversion and given away", () => {
  const event = (playerId: string, eventType: string) => ({ playerId, eventType });
  const make = (penaltyEvents: object[], goals: object[] = [], season = 3) => times(3, () => game([line("a", 1), line("b", 2)], { season, penaltyEvents, goals }));
  const web = (matches: Match[]) => playerWebs("a", [p("a"), p("b")], matches)[0]!.corners!.find((c) => c.key === "penalties")!;
  // Earned the most (100), scored half (50), gave none away (100).
  const all = web(make([event("a", "earned"), event("a", "missed")], [goal("a", true)]));
  assert.deepEqual([all.score, all.detail], [83, "Earned 3, scored 3 of 6, gave away 0"]);
  // Never took one: only earned (100) and given away (0) count.
  const never = web(make([event("a", "earned"), event("a", "conceded")]));
  assert.deepEqual([never.score, never.detail], [50, "Earned 3, none taken, gave away 3"]);
  // Season 2 never recorded who gave one away.
  const old = web(make([event("a", "earned")], [], 2));
  assert.deepEqual([old.score, old.detail], [100, "Earned 3, none taken"]);
});

test("warnings and bans pull discipline down", () => {
  const matches = times(3, () => game([line("a", 1), line("b", 2)], { cards: [{ playerId: "b", cardType: "yellow" }] }));
  assert.equal(score(playerWebs("a", [p("a"), p("b")], matches), "discipline"), 100);
  const banned = playerWebs("a", [p("a", "RW", 1, 2), p("b")], matches);
  assert.equal(score(banned, "discipline"), 0);
  assert.match(banned[0]!.corners!.find((c) => c.key === "discipline")!.detail, /^2\.3 card points/);
});

test("giving away one a game scores 0, and no involvement scores nothing", () => {
  const conceded = { playerId: "b", eventType: "conceded" };
  const penalty = { ...goal("z", true), recordedAt: null };
  const matches = times(3, () => game([line("a", 1), line("b", 2), line("k", 0), line("z", 1, { side: "away" })], { penaltyEvents: [conceded, { playerId: "k", eventType: "saved" }], goals: [penalty] }));
  const players = [p("a", "CB"), p("b", "CB"), p("k", "GK"), p("z", "ST")];
  assert.equal(score(playerWebs("a", players, matches), "penalties"), null);
  assert.equal(score(playerWebs("b", players, matches), "penalties"), 0);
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

test("keepers get total saves and the real save percentage", () => {
  const make = (saves: number | null, season = 3) => times(3, () => game([line("k", 0, { saves }), line("o", 0, { side: "away", saves: saves === null ? null : 2 }), line("a", 1)], { season }));
  const players = [p("k", "GK"), p("o", "GK"), p("a")];
  const corner = (matches: Match[], key: string) => playerWebs("k", players, matches)[0]!.corners!.find((c) => c.key === key)!;
  // 6 saves a game and 2 conceded: 18 of 24.
  assert.deepEqual([corner(make(6), "savePercentage").score, corner(make(6), "savePercentage").detail], [75, "18 saved, 6 conceded"]);
  assert.deepEqual([corner(make(6), "saves").score, corner(make(6), "saves").detail], [100, "18 saves, 1st of 2 keepers"]);
  for (const old of [make(null), make(0, 2)]) assert.deepEqual([corner(old, "saves").score, corner(old, "savePercentage").missing], [null, "Not recorded"]);
});

test("never being involved in a penalty leaves the corner out, and one given away costs little", () => {
  const conceded = (n: number) => Array.from({ length: n }, () => ({ playerId: "b", eventType: "conceded" }));
  const make = (first: number) => [game([line("a", 1), line("b", 2)], { penaltyEvents: conceded(first) }), ...times(9, () => game([line("a", 1), line("b", 2)]))];
  const web = (id: string, given: number) => playerWebs(id, [p("a"), p("b")], make(given))[0]!;
  const corner = (id: string, given: number) => web(id, given).corners!.find((c) => c.key === "penalties")!;
  assert.deepEqual([corner("a", 1).score, corner("a", 1).missing], [null, "None"]);
  const counted = web("a", 1).corners!.filter((c) => c.key !== "penalties").map((c) => c.score!);
  assert.equal(web("a", 1).average, Math.round(counted.reduce((x, y) => x + y, 0) / counted.length));
  // Earned 0 averaged with given away: 1 in 10 games is 90, and 12 in 10 is 0.
  assert.deepEqual([corner("b", 1).score, corner("b", 12).score], [45, 0]);
});
