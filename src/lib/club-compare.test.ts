import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { clubAwards, clubTrophies } from "./club-compare";
import type { Club } from "./clubs";
import type { Match } from "./league";

const clubs = ["real-madrid", "chelsea", "juventus", "barcelona"].map((slug) => ({ slug, name: slug, short: slug, firstSeason: slug === "barcelona" ? 3 : 1, crestPath: null })) as Club[];
const m = (season: number, home: string, away: string, hg: number, ag: number, round: string | null = null, status = "completed") => ({ id: `${season}${home}${away}${round}`, season, matchday: 1, round, date: `${2024 + season}-01-0${round === "Final" ? 9 : 2}T10:00:00Z`, status, homeSlug: home, awaySlug: away, homeGoals: hg, awayGoals: ag }) as unknown as Match;
const matches = [
  m(1, "real-madrid", "chelsea", 17, 16, "Final"),
  m(2, "real-madrid", "juventus", 3, 0), m(2, "juventus", "chelsea", 1, 0),
  m(2, "juventus", "chelsea", 0, 1, "Semi-Final"), m(2, "real-madrid", "chelsea", 6, 2, "Final"),
  m(3, "barcelona", "chelsea", 5, 0), m(3, "barcelona", "chelsea", 0, 0, "Final", "upcoming"),
];

describe("club comparison", () => {
  it("collects medals from every finished season, Season 1 included", () => {
    assert.deepEqual(clubTrophies("real-madrid", matches, clubs), { gold: [1, 2], silver: [], bronze: [] });
    assert.deepEqual(clubTrophies("chelsea", matches, clubs), { gold: [], silver: [1, 2], bronze: [] });
    assert.deepEqual(clubTrophies("juventus", matches, clubs), { gold: [], silver: [], bronze: [1, 2] });
  });
  it("gives nothing for a season that isn't finished", () => {
    assert.deepEqual(clubTrophies("barcelona", matches, clubs), { gold: [], silver: [], bronze: [] });
  });
  it("keeps an award with the club the player won it at", () => {
    const wins = [{ season: 2, award: "boot" as const, playerId: "x" }];
    const rosters = [{ season: 2, player_id: "x", team_slug: "juventus" }, { season: 3, player_id: "x", team_slug: "chelsea" }];
    assert.deepEqual([clubAwards("juventus", wins, rosters).length, clubAwards("chelsea", wins, rosters).length], [1, 0]);
  });
});
