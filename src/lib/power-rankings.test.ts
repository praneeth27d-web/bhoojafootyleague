import { test } from "node:test";
import assert from "node:assert/strict";
import type { Match } from "./league";
import { explainRating, powerRankings, rateClubs, resultValue, seasonMoves, squadsOn, winChance, type RankedPlayer, type RankingData, type RankingTransfer } from "./power-rankings";

const player = (id: string, teamSlug: string, cr: number): RankedPlayer => ({ id, name: id, slug: id, teamSlug, inSquad: true, marketValue: `₹${cr}cr`, position: "CM" });
const squad = (club: string, cr: number, size = 6) => Array.from({ length: size }, (_, i) => player(`${club}${i}`, club, cr));
const transfer = (playerId: string, fromSlug: string, toSlug: string, date: string, swapPlayerId: string | null = null): RankingTransfer => ({ id: playerId + date, playerId, fromSlug, toSlug, date, dealType: "cash", swapPlayerId });
const match = (home: string, away: string, h: number, a: number, date: string, season = 3): Match => ({ id: home + away + date, season, round: null, status: "completed", date: `${date}T06:30:00Z`, homeSlug: home, awaySlug: away, homeGoals: h, awayGoals: a, goals: [], cards: [], penaltyEvents: [], lineups: [], shootout: [], potmId: null }) as unknown as Match;
const data = (extra: Partial<RankingData> = {}): RankingData => ({ season: 3, clubs: ["a", "b", "c"], players: [...squad("a", 50), ...squad("b", 40), ...squad("c", 30)], transfers: [], matches: [], lastSeasonValues: new Map(), ...extra });
const order = (d: RankingData) => powerRankings(d).clubs.map((c) => c.slug);

test("with nothing played, the highest average value leads", () => {
  assert.deepEqual(order(data()), ["a", "b", "c"]);
  assert.equal(powerRankings(data()).updates.length, 0);
  assert.ok(powerRankings(data()).clubs.every((c) => c.change === 0 && c.scores.form === null));
});

test("a bigger squad doesn't help unless its average value is higher", () => {
  const clubs = rateClubs(data({ players: [...squad("a", 45, 6), ...squad("b", 40, 8), ...squad("c", 30)] }), "");
  assert.ok(clubs.find((c) => c.slug === "a")!.scores.value! > clubs.find((c) => c.slug === "b")!.scores.value!);
});

test("a transfer moves the ranking and is explained on its day", () => {
  const players = [...squad("a", 40), ...squad("b", 38), ...squad("c", 30), player("star", "b", 90)];
  const r = powerRankings(data({ players, transfers: [transfer("star", "a", "b", "2026-12-20")] }));
  assert.equal(r.clubs[0]?.slug, "b");
  assert.equal(r.clubs[0]?.change, 1);
  assert.deepEqual(r.updates[0]?.signings.map((s) => [s.from, s.club, s.players[0]?.id]), [["a", "b", "star"]]);
  assert.deepEqual(r.updates[0]?.moves.map((m) => m.slug).sort(), ["a", "b"]);
});

test("later transfers are undone newest first, both sides of a swap included", () => {
  const players = [player("x", "c", 10), player("y", "a", 10)];
  const transfers = [transfer("x", "b", "c", "2026-12-22"), transfer("x", "a", "b", "2026-12-20", "y")];
  assert.equal(squadsOn("2026-12-19", players, transfers).get("x"), "a");
  assert.equal(squadsOn("2026-12-19", players, transfers).get("y"), "b");
  assert.equal(squadsOn("2026-12-21", players, transfers).get("x"), "b");
  assert.deepEqual(seasonMoves("c", { players, transfers }).joined.map((p) => p.id), ["x"]);
});

test("results lift a club, and the best club is always 100", () => {
  const equal = [...squad("a", 40), ...squad("b", 40), ...squad("c", 40)];
  const matches = [match("c", "a", 9, 0, "2027-01-02"), match("c", "b", 7, 1, "2027-01-03")];
  const r = powerRankings(data({ players: equal, matches }));
  assert.equal(r.clubs[0]?.slug, "c");
  assert.ok(r.clubs.every((c) => c.rating >= 1 && c.rating <= 100));
  assert.equal(r.updates.length, 2);
  assert.equal(r.clubs[0]?.rating, 100);
});

test("a club that can't field five says so", () => {
  const players = [...squad("a", 50, 4), ...squad("b", 40), ...squad("c", 30)];
  const clubs = rateClubs(data({ players }), "");
  const a = clubs.find((c) => c.slug === "a")!;
  assert.equal(a.canFieldTeam, false);
  assert.equal(explainRating(a, clubs), "Only 4 players, so they can't field five yet.");
  assert.match(explainRating(clubs.find((c) => c.slug === "b")!, clubs), /\.$/);
});

test("form rewards beating a stronger team more than a weaker one", () => {
  assert.equal(winChance(40, 40), 0.5);
  assert.ok(winChance(45, 35) > 0.6);
  const upset = resultValue(1, winChance(30, 45));
  assert.ok(upset > resultValue(1, winChance(45, 30)) && resultValue(1, winChance(45, 30)) > 0);
  assert.equal(resultValue(9, 0.5), 1);
  assert.equal(resultValue(-9, 0.5), -1);
  assert.equal(resultValue(0, 0.5), 0);
  assert.ok(resultValue(0, 0.5, 1) > 0);
});

test("only the last five matches count as form", () => {
  const equal = [...squad("a", 40), ...squad("b", 40), ...squad("c", 40)];
  const old = [match("a", "b", 9, 0, "2027-01-01")];
  const recent = [2, 3, 4, 5, 6].map((d) => match("a", "c", 1, 1, `2027-01-0${d}`));
  assert.deepEqual(rateClubs(data({ players: equal, matches: recent }), "2027-02-01").find((c) => c.slug === "a")!.scores.form, 100);
  const a = (matches: Match[]) => rateClubs(data({ players: equal, matches }), "2027-02-01");
  assert.equal(a([...old, ...recent]).find((c) => c.slug === "a")!.scores.form, a([...old, ...recent]).find((c) => c.slug === "c")!.scores.form);
});
