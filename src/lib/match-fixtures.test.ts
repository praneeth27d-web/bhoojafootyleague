import { describe, it } from "node:test";
import { strict as assert } from "node:assert";
import { filterFixtures } from "./match-fixtures";

const league = { id: "league", homeSlug: "arsenal", awaySlug: "chelsea", status: "upcoming" as const, round: null, matchday: 1, date: "2026-12-01T10:00:00Z" };
const semi = { ...league, id: "semi", round: "Semi-Final", date: "2026-12-02T10:00:00Z" };
const final = { ...league, id: "final", round: "Final", date: "2026-12-03T10:00:00Z" };

describe("public knockout fixtures", () => {
  it("includes Semi-Final and Final alongside league fixtures in kickoff order", () => {
    assert.deepEqual(filterFixtures([final, league, semi]).map((m) => m.id), ["league", "semi", "final"]);
  });

  it("includes a club's upcoming knockout matches on either side, excluding other clubs and completed games", () => {
    const awaySemi = { ...semi, homeSlug: "juventus", awaySlug: "arsenal" };
    const other = { ...final, id: "other", homeSlug: "juventus", awaySlug: "chelsea" };
    const played = { ...final, id: "played", status: "completed" as const };
    assert.deepEqual(filterFixtures([league, awaySemi, final, other, played], { team: "arsenal", status: "upcoming" }).map((m) => m.id), ["league", "semi", "final"]);
  });

  it("shows completed knockout results when filtering by status", () => {
    const playedFinal = { ...final, status: "completed" as const };
    assert.deepEqual(filterFixtures([league, playedFinal], { status: "completed" }).map((m) => m.id), ["final"]);
  });

  it("does not treat knockout rounds as league matchdays", () => {
    assert.deepEqual(filterFixtures([league, semi, final], { matchday: 1 }).map((m) => m.id), ["league"]);
  });

  it("shows only league or only playoff matches", () => {
    const ids = (competition?: "league" | "playoffs") => filterFixtures([final, league, semi], { competition }).map((m) => m.id);
    assert.deepEqual(ids("league"), ["league"]);
    assert.deepEqual(ids("playoffs"), ["semi", "final"]);
    assert.deepEqual(ids(), ["league", "semi", "final"]);
  });

  it("combines the competition with club and status", () => {
    const playedSemi = { ...semi, status: "completed" as const };
    const other = { ...playedSemi, id: "other", homeSlug: "juventus" , awaySlug: "barcelona" };
    assert.deepEqual(filterFixtures([league, playedSemi, other, final], { competition: "playoffs", team: "chelsea", status: "completed" }).map((m) => m.id), ["semi"]);
  });
});
