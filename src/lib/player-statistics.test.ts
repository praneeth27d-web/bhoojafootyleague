import { describe, test } from "node:test";
import { strict as assert } from "node:assert";
import { calculatePlayerStatistics, compareStatisticValues, type StatGoal } from "./player-statistics";

const goal = (match_id: string, scorer_id: string, is_own_goal = true): StatGoal => ({
  match_id, scorer_id, is_own_goal, assist_id: null, is_penalty: false,
});

describe("Own Goals", () => {
  test("counts own goals separately from goals and G/A in completed matches", () => {
    const stats = calculatePlayerStatistics("player", {
      matches: [{ id: "done", status: "completed", potm_player_id: null }, { id: "next", status: "upcoming", potm_player_id: null }],
      goals: [goal("done", "player"), goal("done", "player"), goal("done", "player", false), goal("done", "other"), goal("next", "player")],
      lineups: [], cards: [], penaltyEvents: [],
    });
    assert.equal(stats.ownGoals, 2);
    assert.equal(stats.goals + stats.assists, 1);
  });

  test("excludes own goals scored as a replacement", () => {
    const stats = calculatePlayerStatistics("player", {
      matches: [{ id: "done", status: "completed", potm_player_id: null }],
      goals: [goal("done", "player")],
      lineups: [{ match_id: "done", player_id: "player", played: true, is_replacement: true }],
      cards: [], penaltyEvents: [],
    });
    assert.equal(stats.ownGoals, 0);
  });

  test("ranks fewer own goals first and treats equal counts as tied", () => {
    assert.deepEqual([3, 0, 1].sort((a, b) => compareStatisticValues(a, b, "lower")), [0, 1, 3]);
    assert.equal(compareStatisticValues(1, 1, "lower"), 0);
  });
});

test("counts a match with three or more goals as one hat-trick, without own goals or replacement games", () => {
  const goal = (match_id: string, is_own_goal = false) => ({ match_id, scorer_id: "p", assist_id: null, is_penalty: false, is_own_goal });
  const many = (n: number, id: string) => Array.from({ length: n }, () => goal(id));
  const match = (id: string) => ({ id, status: "completed", potm_player_id: null });
  const stats = calculatePlayerStatistics("p", {
    matches: ["a", "b", "c", "d"].map(match), cards: [], penaltyEvents: [],
    goals: [...many(3, "a"), ...many(6, "b"), ...many(2, "c"), goal("c", true), ...many(4, "d")],
    lineups: [{ match_id: "d", player_id: "p", played: true, is_replacement: true }],
  });
  assert.equal(stats.hatTricks, 2);
});
