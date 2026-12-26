import { test } from "node:test";
import assert from "node:assert/strict";
import { offencesIn, offencesToStore } from "./season-discipline";

const rishik = { slug: "rishik", warnings: 1, matches_banned: 2 };

test("a ban counts only in the season it happened", () => {
  assert.deepEqual([1, 2, 3].map((s) => offencesIn(rishik, s).matchesBanned), [0, 2, 0]);
  assert.deepEqual(offencesIn(rishik, "all"), { warnings: 1, matchesBanned: 2 });
});

test("new Season 3 numbers are kept apart from Season 2", () => {
  const stored = { slug: "rishik", ...offencesToStore("rishik", { warnings: 1, matchesBanned: 0 }) };
  assert.deepEqual(offencesIn(stored, 3), { warnings: 1, matchesBanned: 0 });
  assert.deepEqual(offencesIn(stored, 2), { warnings: 1, matchesBanned: 2 });
  assert.deepEqual(offencesIn({ slug: "neerav", ...offencesToStore("neerav", { warnings: 2, matchesBanned: 1 }) }, 3), { warnings: 2, matchesBanned: 1 });
});
