import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { biggestTransfers, clubFinder, clubRecords, playerRecords, recordHolders, recordTop, winningRuns } from "./records";
import type { Match } from "./league";

let day = 0;
const m = (season: number, home: string, away: string, hg: number, ag: number, extra: Partial<Match> = {}) => ({
  id: `m${++day}`, season, matchday: 1, round: null, date: new Date(Date.UTC(2026, 0, day)).toISOString(), status: "completed", homeSlug: home, awaySlug: away, homeGoals: hg, awayGoals: ag, goals: [], lineups: [], ...extra,
}) as unknown as Match;
const goal = (scorerId: string, assistId: string | null = null, isOwnGoal = false) => ({ scorerId, assistId, isOwnGoal });
const lineup = (playerId: string, side: string, extra = {}) => ({ playerId, side, played: true, isReplacement: false, ...extra });
const club = (matches: Match[], key: string) => clubRecords(matches, (s) => s.toUpperCase()).find((r) => r.key === key)!;
const player = (matches: Match[], key: string) => playerRecords(matches, (s) => s.toUpperCase(), () => null).find((r) => r.key === key)!;
const top = (r: ReturnType<typeof club>) => recordHolders(r).map((h) => [h.holder, h.label]);

describe("records", () => {
  it("finds the biggest win by margin, home or away, in any season", () => {
    const r = club([m(1, "a", "b", 13, 0), m(2, "a", "c", 3, 17), m(3, "a", "b", 20, 19), m(3, "b", "c", 50, 0, { status: "live" })], "biggestWin");
    assert.deepEqual(top(r), [["c", "17–3"]]);
    assert.equal(r.entries[0]?.detail, "17–3 v A · Season 2 · Matchday 1");
    assert.equal(r.entries[1]?.label, "13–0");
  });
  it("shares the most goals in a match", () => {
    const r = club([m(1, "a", "b", 17, 16), m(2, "b", "c", 17, 2), m(2, "a", "c", 6, 17)], "mostGoals");
    assert.deepEqual(top(r).map((t) => t[0]).sort(), ["a", "b", "c"]);
  });
  it("carries a winning streak across seasons and stops at a draw or loss", () => {
    const all = [m(2, "a", "b", 1, 0), m(2, "b", "a", 1, 1), m(2, "a", "b", 2, 0), m(2, "c", "a", 0, 3), m(3, "a", "c", 1, 0), m(3, "a", "b", 0, 0, { status: "upcoming" })];
    assert.deepEqual(winningRuns(all, "a").map((r) => r.length), [1, 3]);
    const r = club(all, "winningStreak");
    assert.deepEqual([top(r), r.entries[0]?.detail], [[["a", "3 wins"]], "Seasons 2–3 · Still going"]);
    assert.equal(club([...all, m(3, "a", "b", 0, 1)], "winningStreak").entries[0]?.detail, "Seasons 2–3");
  });
  it("counts a player's goals and assists per match, not in total", () => {
    const all = [m(1, "a", "b", 3, 0, { goals: [goal("x"), goal("x"), goal("x")] as Match["goals"] }), m(2, "a", "b", 2, 0, { goals: [goal("x", "y"), goal("y", "x")] as Match["goals"] })];
    assert.deepEqual(top(player(all, "goals")), [["x", "3 goals"]]);
    assert.deepEqual(top(player(all, "assists")).sort(), [["x", "1 assist"], ["y", "1 assist"]]);
    assert.deepEqual([player(all, "goals").entries[0]?.clubSlug, player(all, "goals").entries[0]?.detail], [null, "A 3–0 B · Season 1 · Matchday 1"]);
    assert.deepEqual([top(player(all, "ga")), player(all, "ga").entries[1]?.value], [[["x", "3 G/A"]], 2]);
  });
  it("ignores own goals and replacement appearances", () => {
    const all = [m(2, "a", "b", 3, 0, { goals: [goal("own", null, true), goal("rep"), goal("rep"), goal("x")] as Match["goals"], lineups: [lineup("rep", "home", { isReplacement: true }), lineup("x", "home")] as unknown as Match["lineups"] })];
    assert.deepEqual(top(player(all, "goals")), [["x", "1 goal"]]);
  });
  it("fills in saves once they are recorded, with the club the player played for", () => {
    const base = m(3, "a", "b", 1, 0, { lineups: [lineup("gk", "away")] as unknown as Match["lineups"] });
    assert.deepEqual(player([base], "saves").entries, []);
    const saved = player([{ ...base, lineups: [lineup("gk", "away", { saves: 6 })] as unknown as Match["lineups"] }], "saves").entries[0];
    assert.deepEqual([saved?.label, saved?.clubSlug, saved?.detail], ["6 saves", "b", "0–1 v A · Season 3 · Matchday 1"]);
  });
  it("shows five performances, or every holder when more are level", () => {
    const wins = (n: number, hg: number) => Array.from({ length: n }, () => m(2, "a", "b", hg, 0));
    assert.equal(recordTop(club([...wins(1, 9), ...wins(8, 2)], "biggestWin")).length, 5);
    assert.equal(recordTop(club(wins(7, 2), "biggestWin")).length, 7);
  });
  it("lists the biggest fees and skips free or unrecorded ones", () => {
    const t = (feeCr: number | null, date: string, fromSlug = "a", toSlug = "b") => ({ feeCr, date, fromSlug, toSlug });
    assert.deepEqual(biggestTransfers([t(5, "2"), t(null, "1"), t(0, "1"), t(40, "3"), t(5, "1")]), [t(40, "3"), t(5, "1"), t(5, "2")]);
    assert.deepEqual(biggestTransfers([t(9, "1"), t(4, "1", "c", "a"), t(8, "1", "c", "d")], "a").map((x) => x.feeCr), [9, 4]);
  });
  it("works out a player's club on a date from transfers, swaps included", () => {
    const move = (playerId: string, date: string, fromSlug: string, toSlug: string, swapPlayerId: string | null = null) => ({ playerId, swapPlayerId, fromSlug, toSlug, date });
    const on = clubFinder([move("x", "2026-11-09", "b", "c"), move("x", "2026-09-14", "a", "b", "y")], [{ season: 3, player_id: "z", team_slug: "d" }, { season: 2, player_id: "z", team_slug: "c" }]);
    assert.deepEqual(["2026-09-13", "2026-10-01", "2026-12-01"].map((d) => on("x", `${d}T10:00:00Z`)), ["a", "b", "c"]);
    assert.deepEqual([on("y", "2026-09-13T10:00:00Z"), on("y", "2026-10-01T10:00:00Z"), on("z", "2026-09-13T10:00:00Z"), on("nobody", "2026-09-13T10:00:00Z")], ["b", "a", "c", null]);
  });
  it("counts only what was done for the chosen club", () => {
    const goals = (n: number) => Array.from({ length: n }, () => goal("x", "y")) as Match["goals"];
    const side = (s: string) => [lineup("x", s), lineup("y", s)] as unknown as Match["lineups"];
    const all = [m(1, "a", "b", 4, 0, { goals: goals(4) }), m(2, "a", "c", 2, 0, { goals: goals(2), lineups: side("home") }), m(3, "a", "c", 0, 9, { goals: goals(9), lineups: side("away") })];
    const records = playerRecords(all, (s) => s, () => "a", "a");
    const first = (key: string) => { const e = records.find((r) => r.key === key)?.entries[0]; return e && [e.holder, e.label, e.detail]; };
    assert.deepEqual(first("allTimeGoals"), ["x", "6 goals", "Seasons 1–2"]);
    assert.deepEqual(first("allTimeAssists"), ["y", "6 assists", "Seasons 1–2"]);
    assert.equal(first("allTimeSaves"), undefined);
    assert.equal(first("goals")?.[1], "4 goals");
    assert.deepEqual(clubRecords(all, (s) => s, "a").map((r) => r.entries[0]?.label), ["4–0", "2 wins", "4 goals"]);
    assert.deepEqual(clubRecords(all, (s) => s, "new").map((r) => r.entries.length), [0, 0, 0]);
  });
});
