import { test } from "node:test";
import assert from "node:assert/strict";
import { calculatePlayerStatistics } from "./player-statistics";
import { savePercentage } from "./save-rate";

const t = (minute: number) => `2027-01-02T10:${String(minute).padStart(2, "0")}:00Z`;
const line = (player_id: string, side: "home" | "away", position_index: number, saves: number | null = null, extra: object = {}) => ({ match_id: "m", player_id, side, role: "starter", position_index, played: true, is_replacement: false, saves, ...extra });
const goal = (scorer_id: string, minute: number, is_own_goal = false) => ({ match_id: "m", scorer_id, assist_id: null, is_penalty: false, is_own_goal, created_at: t(minute) });
const data = (extra: object = {}, season = 3) => ({ matches: [{ id: "m", status: "completed", potm_player_id: null, season, home_goals: 2, away_goals: 3 }], goals: [goal("st", 2), goal("st", 9), goal("hd", 12, true)], lineups: [line("gk", "home", 0, 9), line("hd", "home", 1), line("st", "away", 1), line("gk9", "away", 0, null)], cards: [], penaltyEvents: [], ...extra });
const rate = (id: string, d = data()) => { const s = calculatePlayerStatistics(id, d); return [s.saves, s.savePercentage]; };

test("uses saves ÷ (saves + goals conceded) × 100", () => {
  assert.equal(savePercentage(30, 10), 75);
  assert.equal(savePercentage(0, 0), null);
  assert.deepEqual(rate("gk"), [9, 75]);
});

test("a keeper left blank counts as 0 saves, and outfield players have none", () => {
  assert.deepEqual(rate("gk9"), [0, 0]);
  assert.deepEqual(rate("st"), [null, null]);
});

test("nothing shows until saves are recorded, or for Season 2", () => {
  assert.deepEqual(rate("gk", data({ lineups: data().lineups.map((l) => ({ ...l, saves: null })) })), [null, null]);
  assert.deepEqual(rate("gk", data({}, 2)), [null, null]);
});

test("live and replacement saves never count in individual totals", () => {
  assert.deepEqual(rate("gk", data({ matches: [{ ...data().matches[0], status: "live" }] })), [null, null]);
  assert.deepEqual(rate("gk", data({ lineups: data().lineups.map((l) => l.player_id === "gk" ? { ...l, is_replacement: true } : l) })), [null, null]);
});

test("a substitute keeper only answers for goals after coming on", () => {
  const d = data({ lineups: [line("gk", "home", 0, 1), line("gk2", "home", 0, 4, { role: "substitute" }), line("hd", "home", 1), line("st", "away", 1)], subs: [{ match_id: "m", player_out_id: "gk", player_in_id: "gk2", side: "home", created_at: t(5) }] });
  assert.deepEqual(rate("gk", d), [1, 50]);
  assert.deepEqual(rate("gk2", d).map((n) => Math.round(n!)), [4, 67]);
});

test("goals conceded entered in League Admin are split between the keepers", () => {
  const d = (gk: number | null, hd: number | null) => data({ lineups: [line("gk", "home", 0, 8, { goals_conceded: gk }), line("hd", "home", 1, 3, { goals_conceded: hd }), line("st", "away", 1)] });
  assert.deepEqual(rate("gk", d(2, 1)), [8, 80]);
  assert.deepEqual(rate("hd", d(2, 1)), [3, 75]);
  // The starter left on automatic gets the rest, and entering 0 is a real 0.
  assert.deepEqual(rate("gk", d(null, 1)), [8, 80]);
  assert.deepEqual(rate("hd", d(3, 0)), [3, 100]);
});
