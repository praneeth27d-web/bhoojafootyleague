import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { confirmsName, describePlayerRecords } from "./player-delete";

const none = { goals: 0, goalsWithAssist: 0, assists: 0, matches: 0, cards: 0, penaltyEvents: 0, playerOfTheMatch: 0, awardPicks: 0, transfers: 0, usedInSwaps: 0 };

describe("permanent player delete", () => {
  it("has nothing to warn about for a player with no records", () => {
    assert.deepEqual(describePlayerRecords(none), []);
  });
  it("lists goals, lost assists and transfers", () => {
    const lines = describePlayerRecords({ ...none, goals: 4, goalsWithAssist: 1, transfers: 2 });
    assert.equal(lines.length, 3);
    assert.match(lines[0]!, /^4 goals/);
    assert.match(lines[1]!, /1 assist /);
    assert.match(lines[2]!, /Finance/);
  });
  it("only accepts the player's own name", () => {
    assert.equal(confirmsName(" cherry ", "Cherry"), true);
    assert.equal(confirmsName("Cher", "Cherry"), false);
    assert.equal(confirmsName("", ""), false);
  });
});
