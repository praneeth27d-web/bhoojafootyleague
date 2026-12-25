import { test } from "node:test";
import assert from "node:assert/strict";
import type { Match, Player } from "./league";
import { matchFacts, type MatchFact } from "./match-facts";

let day = 1;
const played = (homeSlug: string, awaySlug: string, h: number, a: number, scorer?: { id: string; side: "home" | "away"; goals: number }) => ({
  id: `m${day}`, season: 2, date: `2026-10-${String(day++).padStart(2, "0")}T06:00:00Z`, homeSlug, awaySlug, status: "completed", homeGoals: h, awayGoals: a,
  lineups: scorer ? [{ playerId: scorer.id, side: scorer.side, isReplacement: false }] : [], goals: scorer ? Array(scorer.goals).fill({ scorerId: scorer.id }) : [],
}) as unknown as Match;
const next = { id: "next", season: 3, date: "2027-01-02T06:00:00Z", homeSlug: "a", awaySlug: "b", status: "upcoming" } as unknown as Match;
const player = (id: string, cr = 10) => ({ id, slug: id, name: id, marketValue: `₹${cr}cr` }) as unknown as Player;
const move = (player_id: string, from_slug: string, to_slug: string) => ({ id: player_id, player_id, from_slug, to_slug, happened_on: "2026-12-20", season: 3, deal_type: "cash", fee_cr: 5, fee_payer_slug: to_slug, swap_player_id: null });
const text = (facts: MatchFact[]) => facts.map((f) => f.parts.map((p) => typeof p === "string" ? p : "club" in p ? p.club : p.player.name).join(""));
const facts = (all: Match[], extra: Partial<Parameters<typeof matchFacts>[0]> = {}) => text(matchFacts({ match: next, all, home: [], away: [], transfers: [], rosters: [], ...extra }));

test("meetings, runs, scorers and goals are described from results", () => {
  const all = [played("a", "b", 9, 1, { id: "x", side: "home", goals: 6 }), played("b", "a", 2, 6), played("a", "c", 3, 1)];
  assert.deepEqual(facts(all, { home: [player("x")] }), ["a have won both meetings.", "a have won their last three.", "x has 6 goals against b.", "Their meetings average 9 goals."]);
});

test("new clubs and first meetings are called out without inventing a record", () => {
  assert.deepEqual(facts([played("a", "c", 3, 1)]), ["b are playing their first BFL match."]);
  const sooner = { ...next, id: "sooner", date: "2027-01-01T06:00:00Z", awaySlug: "b", homeSlug: "c" } as Match;
  assert.deepEqual(facts([played("a", "c", 3, 1), sooner]), ["These clubs have never met before."]);
  assert.deepEqual(facts([played("a", "c", 3, 1), played("b", "c", 1, 3)]), ["These clubs have never met before."]);
});

test("players facing an old club are named, and a crowd is counted", () => {
  const all = [played("a", "b", 1, 2)];
  assert.ok(facts(all, { home: [player("x")], transfers: [move("x", "b", "a")] }).includes("x faces his old club b."));
  assert.ok(facts(all, { home: [player("x", 9), player("y", 30)], transfers: [move("x", "b", "a"), move("y", "b", "a")] }).includes("y and x face their old club b."));
  assert.ok(facts(all, { home: [player("x"), player("y", 30)], away: [player("z")], transfers: [move("x", "b", "a"), move("y", "b", "a"), move("z", "a", "b")] }).includes("Three players face their old club, including y."));
});

test("a loan doesn't make a club an old club, and there are never more than four facts", () => {
  const loan = [{ ...move("x", "a", "b"), deal_type: "loan" }, { ...move("x", "b", "a"), id: "back", deal_type: "loan_return", happened_on: "2026-12-22" }];
  assert.ok(!facts([played("a", "b", 1, 2)], { home: [player("x")], transfers: loan }).some((f) => f.includes("old club")));
});
