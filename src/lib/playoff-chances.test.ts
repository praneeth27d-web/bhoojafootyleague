import { test } from "node:test";
import assert from "node:assert/strict";
import type { Match, Team } from "./league";
import { chancePercent, playoffChances, settledPlaces, type SeasonState } from "./playoff-chances";

const slugs = ["a", "b", "c", "d", "e", "f"];
const clubs = slugs.map((slug) => ({ slug, name: slug, short: slug })) as unknown as Team[];
const match = (homeSlug: string, awaySlug: string, h: number | null = null, w: number | null = null, extra: object = {}): Match => ({ id: homeSlug + awaySlug + Math.random(), season: 3, matchday: 1, round: null, status: h === null ? "upcoming" : "completed", date: "2027-01-02T00:00:00Z", homeSlug, awaySlug, homeGoals: h, awayGoals: w, goals: [], lineups: [], shootout: [], ...extra }) as unknown as Match;
const pairs = slugs.flatMap((h, i) => slugs.slice(i + 1).map((a) => [h, a] as const));
/** Every match won by the club earlier in the alphabet. */
const finished = pairs.map(([h, a]) => match(h, a, 5, 2));
const state = (extra: Partial<SeasonState> = {}): SeasonState => ({ clubs, league: pairs.map(([h, a]) => match(h, a)), playoffs: [], history: finished, ratings: new Map([["a", 85], ["b", 70], ["c", 60], ["d", 55], ["e", 50], ["f", 35]]), ...extra });
const sum = (list: { share: number }[]) => list.reduce((total, c) => total + c.share, 0);

test("four clubs reach the playoffs, one finishes first and one wins", () => {
  const r = playoffChances(state(), 2000);
  assert.ok(Math.abs(sum(r.map((c) => c.playoffs)) - 4) < 1e-9);
  assert.ok(Math.abs(sum(r.map((c) => c.first)) - 1) < 1e-9);
  assert.ok(Math.abs(sum(r.map((c) => c.champion)) - 1) < 1e-9);
  assert.equal(r[0]!.slug, "a");
  assert.equal(r.at(-1)!.slug, "f");
  assert.ok(r.every((c) => c.playoffs.settled === "open" && chancePercent(c.playoffs) >= 1 && chancePercent(c.playoffs) <= 99));
});

test("the same season always gives the same chances", () => {
  assert.deepEqual(playoffChances(state(), 500), playoffChances(state(), 500));
});

test("a finished league settles the places, and the Final settles the champion", () => {
  const over = playoffChances(state({ league: finished }), 200);
  assert.deepEqual(over.filter((c) => c.playoffs.settled === "yes").map((c) => c.slug).sort(), ["a", "b", "c", "d"]);
  assert.equal(over.find((c) => c.slug === "e")!.champion.settled, "no");
  assert.equal(over.find((c) => c.slug === "a")!.first.settled, "yes");
  const semis = [match("d", "a", 6, 3, { round: "Semi-Final" }), match("a", "d", 4, 3, { round: "Semi-Final" }), match("b", "c", null, null, { round: "Semi-Final" })];
  const during = playoffChances(state({ league: finished, playoffs: semis }), 200);
  assert.equal(during.find((c) => c.slug === "a")!.champion.settled, "no");
  assert.equal(during.find((c) => c.slug === "a")!.playoffs.settled, "yes");
  const won = playoffChances(state({ league: finished, playoffs: [...semis, match("d", "b", 2, 1, { round: "Final" })] }), 50);
  assert.equal(won.find((c) => c.slug === "d")!.champion.settled, "yes");
  assert.equal(chancePercent(won.find((c) => c.slug === "b")!.champion), 0);
});

test("a place is only certain when no result can change it", () => {
  const left = finished.map((m) => (m.homeSlug === "d" && m.awaySlug === "e" ? match("d", "e") : m));
  const r = settledPlaces(clubs, left, 4);
  // d has 3 points, e has 3: their match decides it.
  assert.deepEqual([r.get("a"), r.get("d"), r.get("e"), r.get("f")], ["yes", "open", "open", "no"]);
  assert.ok([...settledPlaces(clubs, state().league, 4).values()].every((s) => s === "open"));
});

test("a club winning its live match has a better chance", () => {
  const league = state().league;
  const game = { ...league.find((m) => m.homeSlug === "e" && m.awaySlug === "f")!, status: "live" as const };
  const rest = league.map((m) => (m.homeSlug === "e" && m.awaySlug === "f" ? game : m));
  const chance = (home: number) => playoffChances(state({ league: rest, live: new Map([[game.id, { home, draw: 1, away: 99 - home }]]) }), 3000).find((c) => c.slug === "e")!.playoffs.share;
  assert.ok(chance(97) > chance(5) + 0.1);
});
