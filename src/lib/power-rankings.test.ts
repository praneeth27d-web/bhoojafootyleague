import { test } from "node:test";
import assert from "node:assert/strict";
import type { Match } from "./league";
import { lineupRatings, matchChances, powerRankings, rateClubs, ratingHistory, resultValue, seasonMoves, squadsOn, teamForm, winChance, type RankedPlayer, type RankingData, type RankingTransfer } from "./power-rankings";

const player = (id: string, teamSlug: string, cr: number): RankedPlayer => ({ id, name: id, slug: id, teamSlug, inSquad: true, marketValue: `₹${cr}cr`, position: "CM" });
const squad = (club: string, cr: number, size = 6) => Array.from({ length: size }, (_, i) => player(`${club}${i}`, club, cr));
const transfer = (playerId: string, fromSlug: string, toSlug: string, date: string, swapPlayerId: string | null = null): RankingTransfer => ({ id: playerId + date, playerId, fromSlug, toSlug, date, dealType: "cash", swapPlayerId });
const match = (home: string, away: string, h: number, a: number, date: string, season = 3): Match => ({ id: home + away + date, season, round: null, status: "completed", date: `${date}T06:30:00Z`, homeSlug: home, awaySlug: away, homeGoals: h, awayGoals: a, goals: [], cards: [], penaltyEvents: [], lineups: [], shootout: [], potmId: null }) as unknown as Match;
const data = (extra: Partial<RankingData> = {}): RankingData => ({ season: 3, clubs: ["a", "b", "c"], players: [...squad("a", 50), ...squad("b", 40), ...squad("c", 30)], transfers: [], matches: [], lastSeasonValues: new Map(), ...extra });
const order = (d: RankingData) => powerRankings(d).clubs.map((c) => c.slug);

test("with nothing played, the highest average value leads", () => {
  assert.deepEqual(order(data()), ["a", "b", "c"]);
  assert.ok(powerRankings(data()).clubs.every((c) => c.change === 0 && c.scores.form === null));
});

test("a bigger squad doesn't help unless its average value is higher", () => {
  const clubs = rateClubs(data({ players: [...squad("a", 45, 6), ...squad("b", 40, 8), ...squad("c", 30)] }), "");
  assert.ok(clubs.find((c) => c.slug === "a")!.scores.value! > clubs.find((c) => c.slug === "b")!.scores.value!);
});

test("a transfer moves the ranking", () => {
  const players = [...squad("a", 40), ...squad("b", 38), ...squad("c", 30), player("star", "b", 90)];
  const r = powerRankings(data({ players, transfers: [transfer("star", "a", "b", "2026-12-20")] }));
  assert.equal(r.clubs[0]?.slug, "b");
  assert.equal(r.clubs[0]?.change, 1);
});

test("later transfers are undone newest first, both sides of a swap included", () => {
  const players = [player("x", "c", 10), player("y", "a", 10)];
  const transfers = [transfer("x", "b", "c", "2026-12-22"), transfer("x", "a", "b", "2026-12-20", "y")];
  assert.equal(squadsOn("2026-12-19", players, transfers).get("x"), "a");
  assert.equal(squadsOn("2026-12-19", players, transfers).get("y"), "b");
  assert.equal(squadsOn("2026-12-21", players, transfers).get("x"), "b");
  assert.deepEqual(seasonMoves("c", { players, transfers }).joined.map((p) => p.id), ["x"]);
});

test("results lift a club, and every rating stays between 1 and 99", () => {
  const equal = [...squad("a", 40), ...squad("b", 40), ...squad("c", 40)];
  const matches = [match("c", "a", 9, 0, "2027-01-02"), match("c", "b", 7, 1, "2027-01-03")];
  const r = powerRankings(data({ players: equal, matches }));
  assert.equal(r.clubs[0]?.slug, "c");
  assert.ok(r.clubs.every((c) => c.rating >= 1 && c.rating <= 99));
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
  assert.equal(rateClubs(data({ players: equal, matches: recent }), "2027-02-01").find((c) => c.slug === "a")!.scores.form, 60);
  const a = (matches: Match[]) => rateClubs(data({ players: equal, matches }), "2027-02-01");
  assert.equal(a([...old, ...recent]).find((c) => c.slug === "a")!.scores.form, a([...old, ...recent]).find((c) => c.slug === "c")!.scores.form);
});

test("win chances add up to 100, favour the better club and are never certain", () => {
  for (const [a, b] of [[70, 70], [80, 60], [34, 86], [99, 1]] as const) {
    for (const canDraw of [true, false]) {
      const c = matchChances(a, b, canDraw);
      assert.equal(c.home + c.draw + c.away, 100);
      assert.ok(c.home >= 4 && c.away >= 4);
      assert.ok(canDraw ? c.draw >= 1 : c.draw === 0);
      if (a !== b) assert.equal(c.home > c.away, a > b);
    }
  }
  assert.deepEqual(matchChances(99, 1, true), { home: 94, draw: 1, away: 5 });
  assert.ok(matchChances(70, 70, true).draw > matchChances(90, 40, true).draw);
});

test("the graph has the season start and one point per match or transfer day, ending on today's ratings", () => {
  const d = data({ transfers: [transfer("a0", "b", "a", "2026-12-20")], matches: [match("a", "b", 2, 1, "2027-01-02"), match("b", "c", 2, 1, "2027-01-02")] });
  const history = ratingHistory(d);
  assert.deepEqual(history.map((h) => h.day), ["", "2026-12-20", "2027-01-02"]);
  assert.deepEqual(history.at(-1)!.clubs.map((c) => c.rating), powerRankings(d).clubs.map((c) => c.rating));
});

test("the last five matches roll over from last season, but no further back", () => {
  const won = (season: number) => rateClubs(data({ matches: [match("c", "a", 12, 0, "2026-12-06", season)] }), "").find((c) => c.slug === "c")!;
  assert.ok(won(2).scores.form! > 60);
  assert.equal(won(1).scores.form, null);
});

test("a win never lowers form and a defeat never raises it when a bigger result drops out", () => {
  const five = [0.9, 0.6, 0.4, 0.8, 0.7];
  assert.ok(teamForm([...five, 0.4]) >= teamForm(five));
  assert.ok(teamForm(five.map((v) => -v).concat(-0.1)) <= teamForm(five.map((v) => -v)));
  assert.ok(teamForm([...five, -0.5]) < teamForm(five));
});

test("a small win after a big one doesn't lower the winner's form", () => {
  const equal = [...squad("a", 40), ...squad("b", 40), ...squad("c", 40)];
  const form = (matches: Match[]) => rateClubs(data({ players: equal, matches }), "2027-02-01").find((c) => c.slug === "a")!;
  const big = match("a", "b", 12, 0, "2027-01-02");
  assert.ok(form([big]).rating > form([]).rating);
  assert.ok(form([big, match("a", "c", 2, 1, "2027-01-03")]).rating >= form([big]).rating);
});

test("each part shows its real value and place, and clubs level on it share a place", () => {
  const clubs = rateClubs(data({ players: [...squad("a", 45), ...squad("b", 40), ...squad("c", 40)] }), "");
  const of = (slug: string) => clubs.find((c) => c.slug === slug)!;
  assert.deepEqual(["a", "b", "c"].map((s) => of(s).places.superValue), [1, 2, 2]);
  assert.equal(Math.round(of("a").crores.superValue), 45);
  assert.equal(of("a").places.form, null);
});

const five = (ids: string[], side: "home" | "away") => ids.map((playerId, positionIndex) => ({ playerId, side, role: "starter", positionIndex, played: true, isReplacement: false }));
const named = (home: string[], away: string[]) => ({ homeSlug: "a", awaySlug: "b", lineups: [...five(home, "home"), ...five(away, "away")] }) as unknown as Match;
const ids = (club: string) => [0, 1, 2, 3, 4].map((i) => `${club}${i}`);

test("chances follow the players starting, once both lineups are in", () => {
  const d = data();
  const full = lineupRatings(d, named(ids("a"), ids("b")))!;
  assert.ok(full.home > full.away);
  // Club a without its best players, filled with replacements from the weakest club.
  const weak = lineupRatings(d, named(["a0", ...ids("c").slice(0, 4)], ids("b")))!;
  assert.ok(weak.home < weak.away);
  assert.equal(weak.away, full.away);
  assert.equal(lineupRatings(d, named(ids("a").slice(0, 4), ids("b"))), null);
});

test("bench players make no difference once the lineups are in", () => {
  const d = data({ players: [...data().players, player("bench", "a", 1)] });
  const r = lineupRatings(d, named(ids("a"), ids("b")))!;
  assert.ok(Math.abs(r.home - lineupRatings(data(), named(ids("a"), ids("b")))!.home) < 1e-9);
});
