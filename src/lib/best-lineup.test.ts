import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { bestLineup, formationForSeason, mostUsedFormation, playerLine } from "./best-lineup";
import type { Match, Player } from "./league";

const p = (name: string, position: string, extra: Partial<Player> = {}) => ({ id: name, slug: name, name, position, marketValue: "₹30cr", appearances: 0, goals: 0, assists: 0, potm: 0, captain: false, viceCaptain: false, ...extra }) as Player;
const m = (season: number, date: string, homeFormation: string, keeper?: string, extra: Partial<Match> = {}) => ({
  id: date, season, date, status: "completed", homeSlug: "x", awaySlug: "y", homeFormation, awayFormation: "4-0", homeGoals: 1, awayGoals: 1,
  lineups: [{ playerId: keeper ?? "someone", side: "home", role: "starter", positionIndex: 0, played: true, isReplacement: false }], ...extra,
}) as unknown as Match;
const names = (l: ReturnType<typeof bestLineup>) => [l.goalkeeper?.name, ...l.rows.map((r) => r.map((q) => q?.name ?? null))];

describe("best lineup", () => {
  it("uses the most common formation, with the latest winning a tie", () => {
    assert.equal(mostUsedFormation([m(3, "2027-01-01", "3-1"), m(3, "2027-01-02", "2-2"), m(3, "2027-01-03", "2-2")], "x"), "2-2");
    assert.equal(mostUsedFormation([m(3, "2027-01-01", "3-1"), m(3, "2027-01-02", "1-3")], "x"), "1-3");
  });
  it("ignores fixtures that have not been played and falls back to last season", () => {
    const upcoming = m(3, "2027-01-02", "2-2", undefined, { status: "upcoming" });
    assert.equal(formationForSeason([upcoming, m(2, "2026-10-01", "3-1")], "x", 3), "3-1");
    assert.equal(formationForSeason([upcoming], "x", 3), "2-2");
  });
  it("puts players on their own line and a keeper in goal, and benches the rest", () => {
    const squad = [p("St", "ST", { goals: 20, appearances: 5 }), p("Wing", "LW", { goals: 9, appearances: 5 }), p("Cb", "CB", { appearances: 5 }), p("Rb", "RB", { goals: 2, appearances: 5 }), p("Gk", "GK", { appearances: 5 }), p("Extra", "CM", { appearances: 1 })];
    const l = bestLineup(squad, [m(3, "2027-01-02", "2-2", "Gk")], "x", 3);
    assert.deepEqual(names(l), ["Gk", ["Cb", "Rb"], ["Wing", "St"]]);
    assert.deepEqual(l.bench.map((q) => q.name), ["Extra"]);
    assert.equal(l.usesStats, true);
  });
  it("leaves an outfield place empty when the squad has four players", () => {
    const l = bestLineup([p("Gk", "GK"), p("A", "CB"), p("B", "LW"), p("C", "ST")], [], "x", 3);
    assert.equal(l.goalkeeper?.name, "Gk");
    assert.equal(l.rows.flat().filter((q) => q === null).length, 1);
    assert.deepEqual([l.bench.length, l.usesStats], [0, false]);
  });
  it("uses market value before any match has been played", () => {
    const squad = [p("Gk", "GK"), p("A", "CM", { marketValue: "₹50cr" }), p("B", "CM", { marketValue: "₹45cr" }), p("C", "CM", { marketValue: "₹40cr" }), p("D", "CM", { marketValue: "₹35cr" }), p("E", "CM", { marketValue: "₹10cr" })];
    assert.deepEqual(bestLineup(squad, [], "x", 3).bench.map((q) => q.name), ["E"]);
  });
  it("uses someone who has been in goal before when the club has no keeper", () => {
    const squad = [p("Cdm", "CDM", { marketValue: "₹35cr" }), p("Weak", "ST", { marketValue: "₹15cr" }), p("A", "CM"), p("B", "ST"), p("C", "ST")];
    assert.equal(bestLineup(squad, [m(2, "2026-10-01", "2-2", "Cdm")], "x", 3).goalkeeper?.name, "Cdm");
  });
  it("handles an empty squad", () => {
    assert.deepEqual(names(bestLineup([], [], "x", 3)), [undefined, [null, null], [null, null]]);
  });
  it("reads position text", () => {
    assert.deepEqual(["GK", "LB", "CDM", "RW", "ST", null].map(playerLine), ["GK", "DEF", "MID", "FWD", "FWD", "ANY"]);
  });
});
