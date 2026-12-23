import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { describeSeasonContents, seasonAfterDelete } from "./season-delete";

const empty = { matches: 0, transfers: 0, squadPlayers: 0, fundGrants: 0, awardPicks: 0, newPlayers: 0, newClubs: 0 };

describe("season delete", () => {
  it("treats a season with nothing saved as empty", () => {
    assert.deepEqual(describeSeasonContents(empty), []);
  });
  it("lists everything a season still holds", () => {
    assert.deepEqual(describeSeasonContents({ ...empty, matches: 15, transfers: 1, newClubs: 1 }), [
      "15 matches",
      "1 transfer",
      "1 club that joined that season",
    ]);
  });
  it("falls back to the newest season left", () => {
    assert.equal(seasonAfterDelete([4, 3, 2, 1], 4), 3);
    assert.equal(seasonAfterDelete([4, 3, 2, 1], 2), 4);
    assert.equal(seasonAfterDelete([1], 1), null);
  });
});
