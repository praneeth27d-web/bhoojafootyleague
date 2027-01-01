import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { justFinished, matchResult, seasonChampions } from "./match-result";
import type { Match, Team } from "./league";

const name = (s: string) => ({ juve: "Juventus", rma: "Real Madrid", che: "Chelsea" })[s] ?? s;
let day = 0;
const m = (home: string, away: string, hg: number, ag: number, extra: Partial<Match> = {}) => ({ id: `m${++day}`, season: 3, matchday: 1, round: null, date: new Date(Date.UTC(2027, 0, day)).toISOString(), status: "completed", homeSlug: home, awaySlug: away, homeGoals: hg, awayGoals: ag, shootout: [], ...extra }) as unknown as Match;
const kicks = (home: number, away: number) => [...Array(home).fill({ side: "home", scored: true }), ...Array(away).fill({ side: "away", scored: true })] as NonNullable<Match["shootout"]>;
const show = (match: Match, all = [match]) => { const r = matchResult(match, all, name); return r && [r.kind, r.title, r.detail]; };

describe("full-time result", () => {
  it("celebrates the winner of any match, home or away", () => {
    assert.deepEqual(show(m("juve", "rma", 3, 2)), ["win", "Juventus win!", "Juventus 3–2 Real Madrid"]);
    assert.deepEqual(show(m("juve", "rma", 1, 4)), ["win", "Real Madrid win!", "Juventus 1–4 Real Madrid"]);
  });
  it("says so when it is a draw, and nothing before the end", () => {
    assert.deepEqual(show(m("juve", "rma", 2, 2)), ["draw", "It's a draw!", "Juventus 2–2 Real Madrid"]);
    assert.equal(show(m("juve", "rma", 2, 1, { status: "live" })), null);
    assert.equal(matchResult({ ...m("juve", "rma", 0, 0), homeGoals: null }, [], name), null);
  });
  it("uses penalties when a knockout is level", () => {
    assert.deepEqual(show(m("juve", "rma", 2, 2, { round: "Final", shootout: kicks(2, 3) })), ["champions", "Real Madrid are champions!", "Juventus 2–2 Real Madrid, 3–2 on penalties"]);
  });
  it("celebrates whoever goes through over two legs, even after losing on the day", () => {
    const first = m("juve", "che", 5, 1, { round: "Semi-Final" }), second = m("che", "juve", 3, 2, { round: "Semi-Final" });
    assert.deepEqual(show(first, [first, second]), ["win", "Juventus win!", "Juventus 5–1 Chelsea"]);
    assert.deepEqual(show(second, [first, second]), ["win", "Juventus reach the Final!", "7–4 on aggregate"]);
  });
  it("names single semi-finals and 3rd place", () => {
    assert.equal(show(m("juve", "che", 2, 1, { round: "Semi-Final" }))?.[1], "Juventus reach the Final!");
    assert.equal(show(m("juve", "che", 2, 1, { round: "3rd Place" }))?.[1], "Juventus finish 3rd!");
  });
  it("plays only for matches that were live a moment ago", () => {
    const a = m("juve", "rma", 1, 0), b = m("che", "rma", 1, 0);
    assert.deepEqual(justFinished(new Set([a.id]), [a, b]).map((x) => x.id), [a.id]);
    assert.deepEqual(justFinished(new Set(), [a, b]), []);
    assert.deepEqual(justFinished(new Set([a.id]), [{ ...a, homeGoals: null }]), []);
  });
  it("finds the champions and their route once the Final is over", () => {
    const clubs = ["juve", "rma", "che"].map((slug) => ({ slug, name: slug, short: slug })) as Team[];
    const season = [m("rma", "juve", 3, 0), m("juve", "che", 2, 0), m("che", "rma", 0, 1), m("rma", "che", 6, 2, { round: "Final" })];
    const c = seasonChampions(season, clubs)!;
    assert.deepEqual([c.slug, c.leaguePos, c.points, c.route.map((s) => `${s.label} ${s.score} ${s.opponent}`)], ["rma", 1, 6, ["Final 6–2 che"]]);
    assert.equal(seasonChampions([...season.slice(0, 3), { ...season[3]!, status: "upcoming" } as Match], clubs), null);
  });
});
