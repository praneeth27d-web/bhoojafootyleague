import { test } from "node:test";
import assert from "node:assert/strict";
import type { Match, Team } from "./league";
import { rateClubs, type RankingData } from "./power-rankings";
import { applyDeals, countedGuesses, dealValues, openMatches, playersInDeals, possibleDeal, readGoals, whatIfRankings, whatIfTable } from "./what-if";

const teams = ["a", "b", "c"].map((slug) => ({ slug, name: slug, short: slug })) as unknown as Team[];
const match = (id: string, homeSlug: string, awaySlug: string, extra: object = {}): Match => ({ id, matchday: 1, round: null, status: "upcoming", date: "2027-01-02T00:00:00Z", homeSlug, awaySlug, homeGoals: null, awayGoals: null, goals: [], lineups: [], ...extra }) as unknown as Match;
const played = match("p", "a", "b", { status: "completed", homeGoals: 5, awayGoals: 2 });
const next = match("n", "b", "c", { matchday: 2 });

test("typed scores move the table without touching the real matches", () => {
  const league = [played, next];
  const rows = whatIfTable(league, teams, { n: { home: 9, away: 0 } });
  assert.deepEqual(rows.map((r) => [r.team.slug, r.points, r.change]), [["b", 3, 2], ["a", 3, -1], ["c", 0, -1]]);
  assert.equal(next.status, "upcoming");
  assert.equal(next.homeGoals, null);
});

test("a score with one empty box is not counted, but 0–0 is", () => {
  assert.equal(whatIfTable([played, next], teams, { n: { home: 9, away: null } }).find((r) => r.team.slug === "b")!.played, 1);
  assert.equal(countedGuesses([played, next], { n: { home: 9, away: null } }), 0);
  assert.equal(whatIfTable([played, next], teams, { n: { home: 0, away: 0 } }).find((r) => r.team.slug === "c")!.points, 1);
});

test("a finished match keeps its real result", () => {
  assert.equal(whatIfTable([played, next], teams, { p: { home: 0, away: 9 } })[0]!.team.slug, "a");
  assert.deepEqual(openMatches([next, played]).map((m) => m.id), ["n"]);
});

test("no places are shown before the first result", () => {
  assert.ok(whatIfTable([next], teams, { n: { home: 1, away: 0 } }).every((r) => r.change === 0));
});

test("reads typed goals", () => {
  assert.deepEqual(["", "7", "12", "-3", "a", "123"].map(readGoals), [null, 7, 12, 3, null, 12]);
});

const rated = (id: string, home: string, away: string, extra: object = {}) => match(id, home, away, { season: 3, cards: [], penaltyEvents: [], shootout: [], potmId: null, ...extra });
const ranking = (matches: Match[]): RankingData => ({
  season: 3, clubs: ["a", "b", "c"], transfers: [], matches, lastSeasonValues: new Map(),
  players: ["a", "b", "c"].flatMap((club) => Array.from({ length: 5 }, (_, i) => ({ id: club + i, name: club + i, slug: club + i, teamSlug: club, inSquad: true, marketValue: "₹40cr", position: "CM" }))),
});

test("typed scores move the Power Rankings, and clearing them puts it back", () => {
  const d = ranking([rated("p", "a", "b", { status: "completed", homeGoals: 5, awayGoals: 2 }), rated("n", "b", "c", { date: "2027-01-09T00:00:00Z" })]);
  const guessed = whatIfRankings(d, { n: { home: 0, away: 12 } });
  assert.equal(guessed[0]!.slug, "c");
  assert.ok(guessed[0]!.change > 0 && guessed[0]!.ratingChange > 0);
  assert.ok(guessed.find((c) => c.slug === "b")!.ratingChange < 0);
  assert.equal(d.matches[1]!.status, "upcoming");
  const clear = whatIfRankings(d, {});
  assert.deepEqual(clear.map((c) => c.rating), rateClubs(d, "2027-01-02").map((c) => c.rating));
  assert.ok(clear.every((c) => c.change === 0 && c.ratingChange === 0));
});

test("typed scores never count for playoffs or other seasons in the Power Rankings", () => {
  const d = ranking([rated("f", "a", "b", { round: "Final" }), rated("o", "a", "b", { season: 2 })]);
  const typed = { home: 9, away: 0 };
  assert.ok(whatIfRankings(d, { f: typed, o: typed }).every((c) => c.ratingChange === 0));
});

test("a typed win never lowers the winner's rating, even when a bigger win drops out of the last five", () => {
  const wins = [0, 1, 2, 3, 4].map((i) => rated(`w${i}`, "a", i % 2 ? "b" : "c", { season: 2, status: "completed", homeGoals: 14 - i, awayGoals: 0, date: `2026-12-0${i + 1}T00:00:00Z` }));
  const d = ranking([...wins, rated("n", "a", "b")]);
  for (const goals of [1, 3, 9]) assert.ok(whatIfRankings(d, { n: { home: goals, away: 0 } }).find((c) => c.slug === "a")!.ratingChange >= 0);
});

const cash = (playerId: string, toSlug: string) => ({ playerId, toSlug, swapPlayerId: null });
const valued = (matches: Match[] = []) => {
  const d = ranking(matches);
  return { ...d, players: d.players.map((p) => (p.id === "a0" ? { ...p, marketValue: "₹60cr" } : p.id === "b4" ? { ...p, marketValue: "₹10cr" } : p)) };
};

test("a pretend transfer moves the Power Rankings without touching the real squads", () => {
  const d = valued();
  const clubs = whatIfRankings(d, {}, [cash("a0", "c")]);
  assert.equal(clubs[0]!.slug, "c");
  assert.ok(clubs[0]!.ratingChange > 0 && clubs.find((c) => c.slug === "a")!.ratingChange < 0);
  assert.equal(d.players.find((p) => p.id === "a0")!.teamSlug, "a");
  assert.equal(d.transfers.length, 0);
});

test("a swap sends both players the other way", () => {
  const moved = applyDeals(valued().players, [{ playerId: "a0", toSlug: "b", swapPlayerId: "b4" }]);
  assert.deepEqual(["a0", "b4"].map((id) => moved.find((p) => p.id === id)!.teamSlug), ["b", "a"]);
});

test("squad values before and after a swap", () => {
  const cr = (n: number) => n * 10_000_000;
  const [a, b] = dealValues(valued().players, [{ playerId: "a0", toSlug: "b", swapPlayerId: "b4" }]);
  assert.deepEqual([a!.slug, a!.average, b!.slug, b!.average], ["a", { before: cr(44), after: cr(34) }, "b", { before: cr(34), after: cr(44) }]);
});

test("impossible deals are ignored", () => {
  const { players } = valued();
  for (const deal of [cash("a0", "a"), cash("a0", ""), cash("nobody", "b"), { playerId: "a0", toSlug: "b", swapPlayerId: "c1" }]) {
    assert.equal(possibleDeal(players, deal), false);
    assert.deepEqual(applyDeals(players, [deal]), players);
  }
  assert.deepEqual([...playersInDeals([{ playerId: "a0", toSlug: "b", swapPlayerId: "b4" }])], ["a0", "b4"]);
});

test("a pretend transfer never rewrites how past results are judged", () => {
  const d = { ...valued([rated("p", "a", "b", { status: "completed", homeGoals: 5, awayGoals: 2 })]), transfers: [{ id: "t", playerId: "a0", fromSlug: "c", toSlug: "a", date: "2027-01-20", dealType: "cash", swapPlayerId: null }] };
  const form = (deals: ReturnType<typeof cash>[]) => whatIfRankings(d, {}, deals).map((c) => [c.slug, c.scores.form]).sort();
  assert.deepEqual(form([cash("a0", "c"), cash("b0", "a")]), form([]));
});
