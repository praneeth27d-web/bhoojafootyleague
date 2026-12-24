import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { biggestTransfers, buildRecords, recordHolders, recordTop, type RecordData, type RecordScope } from "./records";
import type { AwardWin } from "./award-history";

const player = (id: string, extra = {}) => ({ id, market_value: "₹10cr", warnings: 0, matches_banned: 0, ...extra });
const match = (id: string, season: number, status = "completed", potm: string | null = null) => ({ id, season, status, potm_player_id: potm });
const goals = (match_id: string, scorer_id: string, n: number, is_penalty = false) => Array.from({ length: n }, () => ({ match_id, scorer_id, assist_id: null, is_penalty, is_own_goal: false }));
const data = (extra: Partial<RecordData> = {}): RecordData => ({
  players: [player("a"), player("b"), player("c")],
  matches: [match("s1", 1), match("s2", 2), match("s3", 3), match("next", 3, "upcoming")],
  goals: [...goals("s1", "c", 50), ...goals("s2", "a", 5), ...goals("s3", "a", 4), ...goals("s2", "b", 7), ...goals("next", "c", 9)],
  lineups: [], cards: [], penaltyEvents: [], rosters: [], ...extra,
});
const find = (d: RecordData, key: string, scope: RecordScope, wins: AwardWin[] = []) => buildRecords(d, wins, [], scope).flatMap((g) => g.records).find((r) => r.key === key)!;
const ids = (r: ReturnType<typeof find>) => recordHolders(r).map((h) => h.playerId);

describe("records", () => {
  it("separates one season from all time, and leaves out Season 1 and unplayed matches", () => {
    const season = find(data(), "goals", "season"), all = find(data(), "goals", "all");
    assert.deepEqual([ids(season), season.entries[0]?.label, season.entries[0]?.season], [["b"], "7 goals", 2]);
    assert.deepEqual([ids(all), all.entries[0]?.value], [["a"], 9]);
    assert.ok(!all.entries.some((e) => e.playerId === "c"));
  });
  it("shares a record between everyone level at the top, even past the top five", () => {
    const names = ["a", "b", "c", "d", "e", "f", "g"];
    const r = find(data({ players: names.map((n) => player(n)), goals: names.flatMap((n) => goals("s2", n, 2)) }), "goals", "season");
    assert.equal(recordHolders(r).length, 7);
    assert.equal(recordTop(r).length, 7);
  });
  it("has no holder when nobody has done it", () => {
    assert.deepEqual([find(data(), "redCards", "season").entries, find(data(), "saves", "all").entries], [[], []]);
  });
  it("only counts an award total once the award has been won", () => {
    const wins: AwardWin[] = [{ season: 2, award: "boot", playerId: "b" }];
    assert.equal(find(data(), "boot", "season").entries.length, 0);
    assert.deepEqual(find(data(), "boot", "season", wins).entries.map((e) => [e.playerId, e.label]), [["b", "7 goals"]]);
    assert.equal(find(data(), "boot", "all", [...wins, { season: 3, award: "boot", playerId: "b" }]).entries[0]?.label, "2 wins");
  });
  it("prefers more penalties when the conversion is the same", () => {
    const r = find(data({ goals: [...goals("s2", "a", 1, true), ...goals("s2", "b", 4, true)] }), "penaltyConversion", "season");
    assert.deepEqual([ids(r), r.entries[0]?.label], [["b"], "100% (4 of 4)"]);
  });
  it("keeps a player's highest value after it drops, counting each player once", () => {
    const row = (season: number, player_id: string, market_value: string) => ({ season, player_id, team_slug: "x", captain: false, vice_captain: false, market_value });
    const d = data({ players: [player("a", { market_value: "₹30cr" }), player("b", { market_value: "₹50cr" })], rosters: [row(2, "a", "₹60cr"), row(3, "a", "₹30cr"), row(2, "b", "₹50cr"), row(3, "b", "₹50cr")] });
    for (const scope of ["season", "all"] as const) assert.deepEqual(find(d, "marketValue", scope).entries.map((e) => [e.playerId, e.label, e.season]), [["a", "₹60cr", 2], ["b", "₹50cr", 2]]);
    assert.equal(find(d, "releaseClause", "all").entries[0]?.label, "₹66cr");
  });
  it("lists the biggest fees and skips free or unrecorded ones", () => {
    const t = (feeCr: number | null, date: string) => ({ feeCr, date });
    assert.deepEqual(biggestTransfers([t(5, "2"), t(null, "1"), t(0, "1"), t(40, "3"), t(5, "1")]), [t(40, "3"), t(5, "1"), t(5, "2")]);
  });
});
