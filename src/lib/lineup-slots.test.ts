import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { FORMATIONS, placeStarters, planSlotChange, positionNames, type SlotEntry } from "./lineup-slots";
import { SEASON_TEAM, totwAppearances, totwStats, totwWindows } from "./team-of-week";
import { formMatches } from "./player-form";
import type { Match } from "./league";

const e = (id: string, positionIndex: number, role: SlotEntry["role"] = "starter"): SlotEntry => ({ id: `row-${id}`, playerId: id, role, positionIndex, played: true, isReplacement: false });
const apply = (entries: SlotEntry[], plan: ReturnType<typeof planSlotChange>) => {
  const rows = new Map(entries.map((x) => [x.playerId, x]));
  for (const u of plan.upserts) rows.set(u.player_id, { id: rows.get(u.player_id)?.id ?? `row-${u.player_id}`, playerId: u.player_id, role: u.role, positionIndex: u.position_index, played: u.played, isReplacement: u.is_replacement });
  for (const id of plan.removeIds) for (const [k, v] of rows) if (v.id === id) rows.delete(k);
  const all = [...rows.values()];
  return { five: placeStarters(all.filter((x) => x.role === "starter"), true).map((x) => x?.playerId ?? null), subs: all.filter((x) => x.role === "substitute").map((x) => x.playerId) };
};
const five = [e("a", 0), e("b", 1), e("c", 2), e("d", 3), e("f", 4)];

describe("positions", () => {
  it("gives five names for every formation, and they change with it", () => {
    for (const f of FORMATIONS) assert.equal(new Set(positionNames(f)).size, 5, f);
    assert.deepEqual(positionNames("2-2"), ["Goalkeeper", "Left back", "Right back", "Left forward", "Right forward"]);
    assert.deepEqual(positionNames("1-2-1"), ["Goalkeeper", "Centre back", "Left midfielder", "Right midfielder", "Striker"]);
    assert.equal(positionNames("0-4")[4], "Right wing");
    assert.equal(positionNames("4-0")[4], "Right back");
  });
});

describe("lineup places", () => {
  it("keeps an empty position empty, but packs old lineups in order", () => {
    const list = [e("b", 1), e("d", 3)];
    assert.deepEqual(placeStarters(list, true).map((x) => x?.playerId ?? null), [null, "b", null, "d", null]);
    assert.deepEqual(placeStarters(list, false).map((x) => x?.playerId ?? null), ["b", "d", null, null, null]);
    assert.deepEqual(placeStarters([e("a", 1), e("b", 4), e("c", 4)], true).map((x) => x?.playerId ?? null), ["a", "b", "c", null, null]);
  });
  it("adds a new player and replaces the one already there", () => {
    assert.deepEqual(apply([], planSlotChange([], 3, "x", true, true)), { five: [null, null, null, "x", null], subs: [] });
    assert.equal(planSlotChange([], 3, "x", true, true).upserts[0]?.is_replacement, true);
    assert.deepEqual(apply(five, planSlotChange(five, 1, "x", false, true)), { five: ["a", "x", "c", "d", "f"], subs: [] });
  });
  it("swaps two starters, and a starter with a substitute", () => {
    assert.deepEqual(apply(five, planSlotChange(five, 0, "f", false, true)), { five: ["f", "b", "c", "d", "a"], subs: [] });
    const withSub = [...five, e("s", 0, "substitute")];
    assert.deepEqual(apply(withSub, planSlotChange(withSub, 2, "s", false, true)), { five: ["a", "b", "s", "d", "f"], subs: ["c"] });
  });
  it("moves a player into an empty place and can empty a place", () => {
    const four = five.slice(0, 4);
    assert.deepEqual(apply(four, planSlotChange(four, 4, "a", false, true)), { five: [null, "b", "c", "d", "a"], subs: [] });
    assert.deepEqual(apply(five, planSlotChange(five, 2, null, false, true)), { five: ["a", "b", null, "d", "f"], subs: [] });
  });
  it("does nothing when the same player is chosen again", () => {
    assert.deepEqual(planSlotChange(five, 2, "c", false, true), { upserts: [], removeIds: [] });
  });
});

describe("team of the week", () => {
  const match = (id: string, matchday: number, round: string | null = null, season = 3) => ({ id, matchday, round, season, status: "completed", potm_player_id: null });
  const goal = (match_id: string, scorer_id: string, assist_id: string | null = null) => ({ match_id, scorer_id, assist_id, is_penalty: false, is_own_goal: false });
  const matches = [match("m1", 1), match("m2", 2), match("m3", 3), match("final", 1, "Final"), match("odd", 11), match("old", 1, null, 2)];
  const raw = { matches, goals: [goal("m1", "p"), goal("m2", "q", "p"), goal("m3", "p"), goal("final", "p"), goal("old", "p")], lineups: [], cards: [], penaltyEvents: [] };
  it("pairs each matchday with the next one and ignores a matchday on its own", () => {
    assert.deepEqual(totwWindows(matches, 3), [1, 2]);
  });
  it("adds up only those two matchdays, or the whole season", () => {
    assert.deepEqual(totwStats("p", raw, 3, 1), { goals: 1, assists: 1 });
    assert.deepEqual(totwStats("p", raw, 3, 2), { goals: 1, assists: 1 });
    assert.deepEqual(totwStats("p", raw, 3, SEASON_TEAM), { goals: 3, assists: 1 });
  });
  it("counts Team of the Week appearances without the Team of the Season", () => {
    const pick = (season: number, matchday: number) => ({ season, matchday, slot: 0, player_id: "p", formation: "2-2" });
    const picks = [pick(3, 1), pick(3, 2), pick(3, SEASON_TEAM), pick(4, 1)];
    assert.equal(totwAppearances(picks, "p", 3), 2);
    assert.equal(totwAppearances(picks, "p", "all"), 3);
  });
});

describe("cross-season form", () => {
  it("adds last season from Season 3, and leaves Season 2 alone", () => {
    const all = [1, 2, 3].map((season) => ({ id: String(season), season })) as Match[];
    assert.deepEqual(formMatches(all, [], 3, 3).map((m) => m.season), [2, 3]);
    assert.deepEqual(formMatches(all, [], 2, 3), []);
  });
});
