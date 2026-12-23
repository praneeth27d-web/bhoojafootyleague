import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { buildBracket, tieWinner } from "./bracket";
import { newMoments, type LiveSnapshot } from "./live-moments";
import { shootoutKicks } from "./shootout-kicks";
import type { Match } from "./league";

const m = (id: string, round: string | null, homeSlug: string, awaySlug: string, day: number, score?: [number, number], extra = {}) => ({
  id, round, season: 3, homeSlug, awaySlug, date: `2027-02-${String(day).padStart(2, "0")}`, status: score ? "completed" : "upcoming",
  homeGoals: score?.[0] ?? null, awayGoals: score?.[1] ?? null, goals: [], lineups: [], cards: [], penaltyEvents: [], shootout: [], ...extra,
}) as unknown as Match;
const pens = (home: number, away: number) => ({ shootout: [0, 1, 2].flatMap((n) => [{ side: "home", scored: n < home }, { side: "away", scored: n < away }]) });
const table = ["rma", "juv", "che", "mci", "ars", "bar"];

describe("shootout in the timeline", () => {
  it("lists kicks in order with the running score", () => {
    const kicks = shootoutKicks([{ side: "home", scored: true }, { side: "away", scored: false }, { side: "home", scored: true }]);
    assert.deepEqual(kicks.map((k) => [k.number, k.side, k.scored, k.home, k.away]), [[1, "home", true, 1, 0], [2, "away", false, 1, 0], [3, "home", true, 2, 0]]);
    assert.deepEqual(shootoutKicks(undefined), []);
  });
});

describe("live pop-ups", () => {
  const base: LiveSnapshot = { live: true, home: 1, away: 0, kicks: [], cards: [], penalties: [] };
  const card = { id: "c", playerId: "p", playerName: "Vivek", side: "home", minute: 3, cardType: "yellow" } as Match["cards"][number];
  it("finds new goals, cards, penalties and shootout misses", () => {
    assert.deepEqual(newMoments(base, { ...base, away: 1, cards: [card] }).map((x) => [x.kind, x.side, x.playerName]), [["goal", "away", null], ["yellow", "home", "Vivek"]]);
    const after = { ...base, kicks: [{ side: "home" as const, scored: true }, { side: "away" as const, scored: false }] };
    assert.deepEqual(newMoments(base, after).map((x) => x.kind), ["goal", "shootout_miss"]);
  });
  it("stays quiet for undone events, matches that weren't live, and repeats", () => {
    assert.deepEqual(newMoments({ ...base, cards: [card] }, base), []);
    assert.deepEqual(newMoments({ ...base, live: false }, { ...base, home: 3 }), []);
    assert.deepEqual(newMoments({ ...base, cards: [card] }, { ...base, cards: [card] }), []);
  });
  it("plays three at most", () => assert.equal(newMoments(base, { ...base, home: 9 }).length, 3));
});

describe("bracket", () => {
  it("shows places before the league is finished", () => {
    const b = buildBracket([], []);
    assert.deepEqual(b.semis.map((s) => s.sides.map((x) => x.label)), [["1st", "4th"], ["2nd", "3rd"]]);
    assert.equal(b.final.sides[0].slug, null);
  });
  it("fills in the top four once the league is finished", () => {
    assert.deepEqual(buildBracket([], table).semis.map((s) => s.sides.map((x) => x.slug)), [["rma", "mci"], ["juv", "che"]]);
  });
  it("adds up two legs, uses penalties when level, and moves clubs on", () => {
    const list = [m("a1", "Semi-Final", "mci", "rma", 1, [2, 1]), m("a2", "Semi-Final", "rma", "mci", 2, [3, 1]), m("b1", "Semi-Final", "juv", "che", 1, [1, 1], pens(1, 3))];
    const b = buildBracket(list, table);
    assert.deepEqual(b.semis.map((s) => [s.winner, s.loser]), [["rma", "mci"], ["che", "juv"]]);
    assert.deepEqual(b.semis[0].sides.map((s) => [s.slug, s.seed, s.legs, s.total]), [["rma", 1, [1, 3], 4], ["mci", 4, [2, 1], 3]]);
    assert.deepEqual(b.final.sides.map((s) => s.slug), ["rma", "che"]);
    assert.deepEqual(b.third.sides.map((s) => s.slug), ["juv", "mci"]);
    assert.equal(b.final.winner, null);
  });
  it("does not decide a level or unfinished tie, unless the Final shows who went through", () => {
    assert.equal(tieWinner([m("x", "Semi-Final", "juv", "che", 1, [1, 1])]), null);
    assert.equal(tieWinner([m("x", "Semi-Final", "juv", "che", 1, [3, 0]), m("y", "Semi-Final", "che", "juv", 2)]), null);
    const b = buildBracket([m("x", "Semi-Final", "juv", "che", 1, [1, 1]), m("f", "Final", "rma", "che", 3, [0, 2])], table);
    assert.deepEqual([b.semis[1].winner, b.semis[1].loser, b.final.winner, b.final.loser], ["che", "juv", "che", "rma"]);
  });
  it("opens the next leg when there is one", () => {
    const b = buildBracket([m("a1", "Semi-Final", "mci", "rma", 1, [2, 1]), m("a2", "Semi-Final", "rma", "mci", 2)], table);
    assert.equal(b.semis[0].open?.id, "a2");
  });
});
