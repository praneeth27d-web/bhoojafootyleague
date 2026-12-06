import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { legInfo, seasonFinishes } from "./season-outcomes";
import { releaseClause } from "./market-value";
import { computeAwards } from "./awards";
import type { Match, Player, Team } from "./league";

const m = (o: Partial<Match>): Match => ({ id: "x", season: 3, round: null, matchday: 1, date: "2026-12-01T00:00:00Z", homeSlug: "a", awaySlug: "b", venue: null, status: "completed", homeGoals: 0, awayGoals: 0, goals: [], lineups: [], cards: [], penaltyEvents: [], ...o } as Match);
const teams: Team[] = ["a", "b", "c", "d", "e"].map((s) => ({ slug: s, name: s, short: s }));

describe("leg", () => {
  const first = m({ id: "1", round: "Semi-Final", homeGoals: 3, awayGoals: 1 });
  it("shows 1st leg score under upcoming 2nd leg", () => {
    const second = m({ id: "2", round: "Semi-Final", homeSlug: "b", awaySlug: "a", date: "2026-12-05T00:00:00Z", status: "upcoming", homeGoals: null, awayGoals: null });
    const r = legInfo(second, [first, second]);
    assert.equal(r.firstLeg?.id, "1"); assert.equal(r.aggregate, null);
  });
  it("shows aggregate after 2nd leg", () => {
    const second = m({ id: "2", round: "Semi-Final", homeSlug: "b", awaySlug: "a", date: "2026-12-05T00:00:00Z", homeGoals: 2, awayGoals: 0 });
    assert.deepEqual(legInfo(second, [first, second]).aggregate, { home: 3, away: 3 });
  });
});

describe("history finish", () => {
  it("champion, runner-up, 3rd place match", () => {
    const f = seasonFinishes([
      m({ id: "f", round: "Final", homeSlug: "a", awaySlug: "b", homeGoals: 2, awayGoals: 1 }),
      m({ id: "t", round: "3rd Place", homeSlug: "c", awaySlug: "d", homeGoals: 0, awayGoals: 1 }),
    ], teams);
    assert.equal(f.get("a")?.playoff, "Champion");
    assert.equal(f.get("b")?.playoff, "Runner-up");
    assert.equal(f.get("d")?.playoff, "3rd place");
    assert.equal(f.get("c")?.playoff, "4th place");
  });
  it("nothing applied before the final is done", () => {
    const f = seasonFinishes([m({ round: "Final", status: "upcoming", homeGoals: null, awayGoals: null })], teams);
    assert.equal(f.get("a")?.playoff, null);
  });
});

describe("release clause", () => {
  it("is 10% above market value", () => { assert.equal(releaseClause("50cr"), "₹55cr"); assert.equal(releaseClause(null), null); });
});

describe("manual awards", () => {
  it("glove and wall come only from admin picks", () => {
    const p = (id: string) => ({ id, name: id, goals: 0, assists: 0, potm: 0, position: "GK" } as unknown as Player);
    const r = computeAwards([p("x"), p("y")], [], { glove: ["y", "x"], wall: [] });
    assert.deepEqual(r.glove.map((e) => e.player.id), ["y", "x"]);
    assert.deepEqual(r.wall, []);
  });
});
