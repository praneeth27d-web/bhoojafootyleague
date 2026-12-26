import { test } from "node:test";
import assert from "node:assert/strict";
import { liveSnapshot, newMoments } from "./live-moments";
import type { Match } from "./league";
import { keeperAt } from "./penalty-saves";
import { calculatePlayerStatistics } from "./player-statistics";

const t = (minute: number) => `2027-01-02T10:${String(minute).padStart(2, "0")}:00Z`;
const line = (player_id: string, side: "home" | "away", position_index: number, extra: object = {}) => ({ match_id: "m", player_id, side, role: "starter", position_index, played: true, is_replacement: false, ...extra });
const pen = (minute: number, scorer_id = "striker") => ({ match_id: "m", scorer_id, assist_id: null, is_penalty: true, is_own_goal: false, created_at: t(minute) });
const event = (player_id: string, event_type: string) => ({ match_id: "m", player_id, event_type });
const data = (extra: object = {}, season = 3) => ({ matches: [{ id: "m", status: "completed", potm_player_id: null, season }], goals: [pen(5)], lineups: [line("striker", "home", 1), line("gk", "away", 0), line("cb", "away", 1)], cards: [], penaltyEvents: [event("striker", "missed"), event("gk", "saved"), event("cb", "conceded")], ...extra });

test("save % counts saves against penalties scored past that keeper", () => {
  const gk = calculatePlayerStatistics("gk", data());
  assert.deepEqual([gk.penaltySaves, gk.penaltySaveRate, gk.penaltiesGivenAway], [1, 50, 0]);
  const cb = calculatePlayerStatistics("cb", data());
  assert.deepEqual([cb.penaltySaves, cb.penaltySaveRate, cb.penaltiesGivenAway], [0, null, 1]);
});

test("a penalty that missed the goal doesn't change the keeper's save %", () => {
  assert.equal(calculatePlayerStatistics("gk", data({ penaltyEvents: [event("striker", "missed")] })).penaltySaveRate, 0);
  assert.equal(calculatePlayerStatistics("gk", data({ goals: [], penaltyEvents: [event("striker", "missed")] })).penaltySaveRate, null);
});

test("seasons without these records show nothing instead of 0", () => {
  const old = calculatePlayerStatistics("gk", data({}, 2));
  assert.deepEqual([old.penaltySaves, old.penaltySaveRate, old.penaltiesGivenAway], [null, null, null]);
});

test("a substitute keeper faces the penalties after coming on", () => {
  const subs = [{ match_id: "m", player_out_id: "gk", player_in_id: "gk2", side: "away", created_at: t(8) }];
  const d = data({ goals: [pen(5), pen(12)], penaltyEvents: [], subs, lineups: [...data().lineups, line("gk2", "away", 0, { role: "substitute" })] });
  assert.equal(calculatePlayerStatistics("gk2", d).penaltySaveRate, 0);
  assert.equal(keeperAt("gk", [{ outId: "gk", inId: "gk2", at: t(8) }], t(5)), "gk");
  assert.equal(keeperAt("gk", [{ outId: "gk", inId: "gk2", at: t(8) }], t(12)), "gk2");
});

test("who saved it and who gave it away never play a pop-up", () => {
  const at = (types: string[]) => liveSnapshot({ status: "live", homeSlug: "a", awaySlug: "b", goals: [], lineups: [], cards: [], penaltyEvents: types.map((eventType) => ({ id: eventType, eventType, side: "home", playerName: "x" })) } as unknown as Match);
  assert.deepEqual(newMoments(at([]), at(["earned", "conceded", "missed", "saved"])).map((m) => m.kind), ["earned", "missed"]);
});
