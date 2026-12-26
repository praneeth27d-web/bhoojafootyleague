import { test } from "node:test";
import assert from "node:assert/strict";
import type { Match, Team } from "./league";
import { countedGuesses, openMatches, readGoals, whatIfTable } from "./what-if";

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
