import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { axisTicks, careerValues, playerCareer } from "./player-career";

const match = (id: string, season: number) => ({ id, season, status: "completed", potm_player_id: null });
const goal = (match_id: string, scorer_id: string, assist_id: string | null = null) => ({ match_id, scorer_id, assist_id, is_penalty: false, is_own_goal: false });
const row = (season: number, player_id: string) => ({ season, player_id, team_slug: "x", captain: false, vice_captain: false });
const lineup = (match_id: string, player_id: string, is_replacement = false) => ({ match_id, player_id, played: true, is_replacement });

describe("player career", () => {
  const data = {
    matches: [match("a", 1), { ...match("b", 2), potm_player_id: "p" }, match("c", 3)],
    goals: [goal("a", "p"), goal("b", "p"), goal("b", "p"), goal("b", "q", "p"), goal("c", "q", "p")],
    lineups: [lineup("b", "p"), lineup("b", "guest", true), lineup("b", "left")],
    cards: [], penaltyEvents: [], rosters: [row(1, "p"), row(2, "p"), row(3, "p")],
  };
  it("lists each season newest first with goals, assists and the total, without Season 1", () => {
    assert.deepEqual(playerCareer("p", data), [
      { season: 3, goals: 0, assists: 1, total: 1, potm: 0, saves: null },
      { season: 2, goals: 2, assists: 1, total: 3, potm: 1, saves: null },
    ]);
  });
  it("includes a season the player played in without a squad record, but not replacement games", () => {
    assert.deepEqual(playerCareer("left", data).map((s) => s.season), [2]);
    assert.deepEqual(playerCareer("guest", data), []);
  });
});

describe("career market value", () => {
  const row = (season: number, player_id: string, market_value: string | null) => ({ season, player_id, team_slug: "x", captain: false, vice_captain: false, market_value });
  it("keeps each season's own value and follows the profile for the newest season", () => {
    const rosters = [row(3, "a", "₹30cr"), row(1, "a", "₹25cr"), row(2, "a", "₹25cr"), row(2, "b", "₹90cr")];
    assert.deepEqual(careerValues("a", "₹35cr", rosters), [{ season: 2, amount: 250_000_000 }, { season: 3, amount: 350_000_000 }]);
  });
  it("leaves out seasons with no value", () => {
    assert.deepEqual(careerValues("a", null, [row(2, "a", "₹25cr"), row(3, "a", null)]).map((v) => v.season), [2]);
    assert.deepEqual(careerValues("nobody", "₹35cr", []), []);
  });
});

describe("market value axis", () => {
  it("uses round steps that always reach the highest value", () => {
    assert.deepEqual([56, 50, 10, 3, 1].map(axisTicks), [[0, 20, 40, 60], [0, 20, 40, 60], [0, 5, 10], [0, 1, 2, 3], [0, 0.5, 1]]);
    for (let n = 1; n <= 200; n++) assert.ok(axisTicks(n * 1e7).at(-1)! >= n * 1e7 && axisTicks(n * 1e7).length <= 6, String(n));
  });
});
