import { test } from "node:test";
import assert from "node:assert/strict";
import { clubsForSeason, qualification, validateNewClub, type Club } from "./clubs";
import { computeStandings, getTeam } from "./league";

const oldClub: Club = { slug: "arsenal", name: "Arsenal", short: "ARS", firstSeason: 1, crestPath: null };
const newClub: Club = { slug: "new-club", name: "New Club", short: "NEW", firstSeason: 3, crestPath: null };

test("New club cannot start in Seasons 1 or 2, but can start in Season 3 and onwards", () => {
  assert.notEqual(validateNewClub("New Club", "NEW", 1), null);
  assert.notEqual(validateNewClub("New Club", "NEW", 2), null);
  assert.equal(validateNewClub("New Club", "NEW", 3), null);
  assert.equal(validateNewClub("New Club", "NEW", 4), null);
});
test("new clubs are absent in Seasons 1 and 2 and included from Season 3 onwards", () => {
  const clubs = [oldClub, newClub];
  assert.deepEqual(clubsForSeason(clubs, 1).map((c) => c.slug), ["arsenal"]);
  assert.deepEqual(clubsForSeason(clubs, 2).map((c) => c.slug), ["arsenal"]);
  assert.deepEqual(clubsForSeason(clubs, 3).map((c) => c.slug), ["arsenal", "new-club"]);
  assert.deepEqual(clubsForSeason(clubs, 4).map((c) => c.slug), ["arsenal", "new-club"]);
});
test("the top 4 qualify for playoffs from Season 3 onwards", () => {
  for (const season of [3, 4]) assert.deepEqual([1, 2, 3, 4].map((pos) => qualification(season, pos, 6)), ["playoffs", "playoffs", "playoffs", "playoffs"]);
});
test("the last 2 are eliminated from Season 3 onwards, not every club outside the top 4", () => {
  assert.deepEqual([5, 6].map((pos) => qualification(3, pos, 6)), ["eliminated", "eliminated"]);
  assert.equal(qualification(4, 5, 8), "none");
  assert.deepEqual([7, 8].map((pos) => qualification(4, pos, 8)), ["eliminated", "eliminated"]);
});
test("earlier-season qualification rules remain unchanged", () => {
  assert.deepEqual([1, 2, 3, 4, 5].map((pos) => qualification(2, pos, 5)), ["qualified", "playoffs", "playoffs", "eliminated", "eliminated"]);
});
test("standings include only the supplied season-eligible clubs, including clubs without matches", () => {
  assert.equal(computeStandings([], clubsForSeason([oldClub, newClub], 2)).length, 1);
  assert.equal(computeStandings([], clubsForSeason([oldClub, newClub], 3)).length, 2);
});
test("Barcelona resolves as a club and is eligible only from Season 3", () => {
  const barcelona = getTeam("barcelona");
  assert.equal(barcelona?.name, "Manchester United");
  assert.ok(barcelona);
  const clubs: Club[] = [oldClub, { ...barcelona, firstSeason: 3, crestPath: null }];
  assert.equal(clubsForSeason(clubs, 2).some((club) => club.slug === "barcelona"), false);
  assert.equal(clubsForSeason(clubs, 3).some((club) => club.slug === "barcelona"), true);
});