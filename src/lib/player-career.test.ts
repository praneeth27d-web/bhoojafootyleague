import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { playerCareer } from "./player-career";

const match = (id: string, season: number) => ({ id, season, status: "completed", potm_player_id: null });
const goal = (match_id: string, scorer_id: string, assist_id: string | null = null) => ({ match_id, scorer_id, assist_id, is_penalty: false, is_own_goal: false });
const row = (season: number, player_id: string) => ({ season, player_id, team_slug: "x", captain: false, vice_captain: false });
const lineup = (match_id: string, player_id: string, is_replacement = false) => ({ match_id, player_id, played: true, is_replacement });

describe("player career", () => {
  const data = {
    matches: [match("a", 1), match("b", 2), match("c", 3)],
    goals: [goal("a", "p"), goal("b", "p"), goal("b", "p"), goal("b", "q", "p"), goal("c", "q", "p")],
    lineups: [lineup("b", "p"), lineup("b", "guest", true), lineup("b", "left")],
    cards: [], penaltyEvents: [], rosters: [row(1, "p"), row(2, "p"), row(3, "p")],
  };
  it("lists each season newest first with goals, assists and the total, without Season 1", () => {
    assert.deepEqual(playerCareer("p", data), [
      { season: 3, goals: 0, assists: 1, total: 1, saves: null },
      { season: 2, goals: 2, assists: 1, total: 3, saves: null },
    ]);
  });
  it("includes a season the player played in without a squad record, but not replacement games", () => {
    assert.deepEqual(playerCareer("left", data).map((s) => s.season), [2]);
    assert.deepEqual(playerCareer("guest", data), []);
  });
});
