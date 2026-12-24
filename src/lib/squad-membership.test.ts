import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { marketValueStore, squadMembership } from "./squad-membership";

const row = (season: number, player_id: string, team_slug: string, extra = {}) => ({ season, player_id, team_slug, captain: false, vice_captain: false, loan_from_slug: null, loan_until: null, ...extra });
const profile = (id: string, team_slug: string, extra = {}) => ({ id, team_slug, captain: false, vice_captain: false, loan_from_slug: null, loan_until: null, ...extra });

describe("squad membership", () => {
  it("uses the season squad record when the profile still has the old club", () => {
    const club = squadMembership([row(2, "a", "arsenal"), row(3, "a", "chelsea")], 3);
    assert.equal(club(profile("a", "barcelona")).teamSlug, "chelsea");
  });
  it("keeps the current captain, which is saved on the profile", () => {
    const club = squadMembership([row(3, "a", "juventus")], 3);
    assert.equal(club(profile("a", "juventus", { captain: true })).captain, true);
  });
  it("marks a player with no record in the season as not in a squad", () => {
    const club = squadMembership([row(2, "a", "chelsea"), row(3, "b", "chelsea")], 3);
    assert.equal(club(profile("a", "arsenal")).inSquad, false);
    assert.equal(club(profile("b", "chelsea")).inSquad, true);
  });
  it("ignores an old loan on the profile once the season squad record says otherwise", () => {
    const club = squadMembership([row(3, "a", "chelsea")], 3);
    assert.equal(club(profile("a", "arsenal", { loan_from_slug: "chelsea" })).loanFromSlug, null);
  });
  it("leaves earlier seasons on their own records", () => {
    const club = squadMembership([row(2, "a", "arsenal", { captain: true }), row(3, "a", "chelsea")], 2);
    const a = club(profile("a", "chelsea"));
    assert.deepEqual([a.teamSlug, a.captain, a.inSquad], ["arsenal", true, true]);
    assert.equal(club(profile("z", "juventus")).inSquad, true);
  });
  it("carries the last squads into a new season that has none yet", () => {
    const club = squadMembership([row(3, "a", "chelsea")], 4);
    assert.equal(club(profile("a", "barcelona")).teamSlug, "chelsea");
  });
});

describe("market value per season", () => {
  const row = (season: number, market_value: string) => ({ season, player_id: "a", team_slug: "x", captain: false, vice_captain: false, market_value });
  const rosters = [row(2, "₹40cr"), row(3, "₹34cr")];
  it("saves a past season separately and the newest one on the profile", () => {
    assert.deepEqual(marketValueStore(rosters, "a", 2), { past: true, value: "₹40cr" });
    assert.deepEqual(marketValueStore(rosters, "a", 3), { past: false, value: null });
  });
  it("treats a player's last season as the newest when they have left", () => {
    assert.equal(marketValueStore([row(2, "₹40cr")], "a", 2).past, false);
    assert.equal(marketValueStore(rosters, "b", 2).past, false);
  });
});
