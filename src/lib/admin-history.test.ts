import { test } from "node:test";
import assert from "node:assert/strict";
import { createHistory, describeEntry, type Db, type Filter, type Row } from "./admin-history";

/** A tiny stand-in for the real database, with its cascades and triggers. */
function fakeDb(start: Record<string, Row[]>) {
  const tables: Record<string, Row[]> = structuredClone(start);
  const rows = (t: string) => (tables[t] ??= []);
  const hit = (r: Row, filters: Filter[]) => filters.every((f) => (f.op === "eq" ? r[f.column] === f.value : (f.value as unknown[]).includes(r[f.column])));
  let id = 0;
  const cascade: Record<string, [string, string][]> = { matches: [["match_goals", "match_id"], ["match_lineups", "match_id"]], players: [["match_goals", "scorer_id"], ["match_lineups", "player_id"], ["season_rosters", "player_id"]] };
  const ok = (data: Row[]) => ({ data: structuredClone(data), error: null });
  const remove = (t: string, test: (r: Row) => boolean) => {
    const gone = rows(t).filter(test);
    tables[t] = rows(t).filter((r) => !test(r));
    for (const [child, column] of cascade[t] ?? []) remove(child, (r) => gone.some((g) => g["id"] === r[column]));
    if (t === "players") for (const m of rows("matches")) if (gone.some((g) => g["id"] === m["potm_player_id"])) m["potm_player_id"] = null;
    return gone;
  };
  const control = { failReads: false };
  const db: Db = {
    select: async (t, f) => (control.failReads ? { data: null, error: { message: "offline" } } : ok(rows(t).filter((r) => hit(r, f)))),
    insert: async (t, add) => {
      const made = add.map((r) => ({ id: `new${id++}`, ...structuredClone(r) }));
      rows(t).push(...made);
      if (t === "players") for (const p of made) rows("season_rosters").push({ id: `auto${id++}`, season: 3, player_id: p.id, team_slug: (p as Row)["team_slug"] });
      return ok(made);
    },
    update: async (t, values, f) => { const found = rows(t).filter((r) => hit(r, f)); found.forEach((r) => Object.assign(r, values, { updated_at: id++ })); return ok(found); },
    upsert: async (t, add, on) => ok(add.map((r) => { const old = rows(t).find((o) => on.split(",").every((c) => o[c] === r[c])); if (old) return Object.assign(old, r); const made = { id: `new${id++}`, ...r }; rows(t).push(made); return made; })),
    remove: async (t, f) => ok(remove(t, (r) => hit(r, f))),
    rpc: async (_n, a) => { rows("transfers").push({ id: `t${id++}`, player_id: a["p_player_id"], to_slug: a["p_to_slug"] }); for (const r of [...rows("season_rosters"), ...rows("players")]) if (r["player_id"] === a["p_player_id"] || r["id"] === a["p_player_id"]) r["team_slug"] = a["p_to_slug"]; return { data: "x", error: null }; },
  };
  return { db, tables, control };
}

const start = () => ({
  players: [{ id: "p1", name: "Vivek", team_slug: "madrid" }, { id: "p2", name: "Neerav", team_slug: "chelsea" }],
  matches: [{ id: "m1", home_slug: "madrid", away_slug: "chelsea", status: "live", home_goals: 0, venue: "A", potm_player_id: "p1" }],
  match_goals: [{ id: "g1", match_id: "m1", scorer_id: "p1", assist_id: null }],
  match_lineups: [{ id: "l1", match_id: "m1", player_id: "p1", side: "home", played: true }, { id: "l2", match_id: "m1", player_id: "p2", side: "away", played: false }],
  season_rosters: [{ id: "r1", season: 3, player_id: "p1", team_slug: "madrid" }, { id: "r2", season: 3, player_id: "p2", team_slug: "chelsea" }],
  transfers: [] as Row[], seasons: [{ id: "s3", number: 3 }], season_award_picks: [] as Row[],
});
/** Row order and the automatic updated_at don't matter. */
const clean = (t: Record<string, Row[]>) => Object.fromEntries(Object.entries(t).filter(([, r]) => r.length).map(([k, r]) => [k, r.map(({ updated_at: _u, ...rest }) => JSON.stringify(rest, Object.keys(rest).sort())).sort()]));
const eq = (column: string, value: unknown): Filter => ({ op: "eq", column, value });
function setup() {
  let time = 0;
  const fake = fakeDb(start());
  const history = createHistory(fake.db, () => time);
  return { ...fake, history, wait: () => { time += 1000; } };
}
/** Undo must bring back exactly what was there, and redo exactly what was done. */
async function roundTrip(act: (s: ReturnType<typeof setup>) => Promise<unknown>, actions = 1) {
  const s = setup();
  const before = clean(s.tables);
  await act(s);
  const after = clean(s.tables);
  assert.notDeepEqual(after, before);
  assert.equal(s.history.get().undo.length, actions);
  for (let i = 0; i < actions; i++) assert.equal((await s.history.undo()).error, null);
  assert.deepEqual(clean(s.tables), before);
  for (let i = 0; i < actions; i++) assert.equal((await s.history.redo()).error, null);
  assert.deepEqual(clean(s.tables), after);
  for (let i = 0; i < actions; i++) assert.equal((await s.history.undo()).error, null);
  assert.deepEqual(clean(s.tables), before);
}

test("a goal and its score undo together", () => roundTrip(async ({ history }) => {
  await history.write({ kind: "insert", table: "match_goals", rows: [{ match_id: "m1", scorer_id: "p2" }] });
  await history.write({ kind: "update", table: "matches", values: { home_goals: 1 }, filters: [eq("id", "m1")] });
  await history.write({ kind: "update", table: "match_lineups", values: { played: true }, filters: [eq("match_id", "m1"), { op: "in", column: "player_id", value: ["p2"] }] });
}));

test("separate saves undo one at a time", () => roundTrip(async ({ history, wait }) => {
  await history.write({ kind: "update", table: "matches", values: { venue: "B" }, filters: [eq("id", "m1")] });
  wait();
  await history.write({ kind: "update", table: "matches", values: { venue: "C" }, filters: [eq("id", "m1")] });
}, 2));

test("a deleted match comes back with its goals and lineups", () => roundTrip(({ history }) => history.write({ kind: "delete", table: "matches", filters: [eq("id", "m1")] })));

test("a deleted player comes back everywhere, player of the match included", () => roundTrip(({ history }) => history.write({ kind: "delete", table: "players", filters: [eq("id", "p1")] })));

test("a new player and the squad row the database adds undo and redo", () => roundTrip(({ history }) => history.write({ kind: "insert", table: "players", rows: [{ name: "New", team_slug: "madrid" }] })));

test("a transfer puts the squad, the player and the list back", () => roundTrip(({ history }) => history.rpc("record_transfer_deal", { p_player_id: "p1", p_to_slug: "chelsea", p_season: 3 })));

test("lineup changes undo", () => roundTrip(({ history }) => history.write({ kind: "upsert", table: "match_lineups", rows: [{ match_id: "m1", player_id: "p2", side: "away", played: true }, { match_id: "m1", player_id: "p3", side: "away", played: true }], onConflict: "match_id,player_id,side" })));

test("replacing an award pick undoes as one action", () => roundTrip(async ({ history }) => {
  await history.write({ kind: "delete", table: "season_award_picks", filters: [eq("rank", 1)] });
  await history.write({ kind: "insert", table: "season_award_picks", rows: [{ rank: 1, player_id: "p1" }] });
}));

test("undo never overwrites something changed since, but ignores other fields", async () => {
  const s = setup();
  await s.history.write({ kind: "update", table: "matches", values: { venue: "B" }, filters: [eq("id", "m1")] });
  s.tables["matches"]![0]!["home_goals"] = 4;
  assert.equal((await s.history.undo()).error, null);
  assert.deepEqual([s.tables["matches"]![0]!["venue"], s.tables["matches"]![0]!["home_goals"]], ["A", 4]);
  await s.history.redo();
  s.tables["matches"]![0]!["venue"] = "Z";
  assert.match((await s.history.undo()).error!, /changed again since/);
  assert.equal(s.tables["matches"]![0]!["venue"], "Z");
  assert.equal(s.history.get().undo.length, 1);
});

test("undo won't remove a match or season that has gained results", async () => {
  const s = setup();
  const made = await s.history.write({ kind: "insert", table: "matches", rows: [{ home_slug: "madrid", away_slug: "chelsea" }] });
  s.tables["match_goals"]!.push({ id: "g9", match_id: made.data![0]!["id"], scorer_id: "p1" });
  assert.match((await s.history.undo()).error!, /added to it since/);
  const t = setup();
  await t.history.write({ kind: "insert", table: "seasons", rows: [{ number: 4 }] });
  t.tables["matches"]!.push({ id: "m9", season: 4 });
  assert.match((await t.history.undo()).error!, /This season has matches/);
});

test("a new save clears redo, and failed or empty saves aren't recorded", async () => {
  const s = setup();
  const save = (venue: string) => { s.wait(); return s.history.write({ kind: "update", table: "matches", values: { venue }, filters: [eq("id", "m1")] }); };
  await save("B"); await s.history.undo(); await save("C");
  assert.deepEqual([s.history.get().undo.length, s.history.get().redo.length], [1, 0]);
  await save("C");
  await s.history.write({ kind: "update", table: "matches", values: { venue: "Q" }, filters: [eq("id", "nobody")] });
  assert.equal(s.history.get().undo.length, 1);
});

test("a save that couldn't be recorded still saves and forgets older ones", async () => {
  const s = setup();
  await s.history.write({ kind: "update", table: "matches", values: { venue: "B" }, filters: [eq("id", "m1")] });
  s.wait(); s.control.failReads = true;
  await s.history.write({ kind: "update", table: "matches", values: { venue: "C" }, filters: [eq("id", "m1")] });
  assert.equal(s.tables["matches"]![0]!["venue"], "C");
  assert.equal(s.history.get().undo.length, 0);
});

test("actions have readable names", async () => {
  const names = { player: (id: unknown) => (id === "p1" ? "Vivek" : "?"), club: String };
  const s = setup();
  const name = () => describeEntry(s.history.get().undo.at(-1)!, names);
  await s.history.write({ kind: "insert", table: "match_goals", rows: [{ match_id: "m1", scorer_id: "p1" }] });
  assert.equal(name(), "Goal by Vivek"); s.wait();
  await s.history.write({ kind: "update", table: "matches", values: { status: "completed" }, filters: [eq("id", "m1")] });
  assert.equal(name(), "Full time: madrid v chelsea"); s.wait();
  await s.history.rpc("record_transfer_deal", { p_player_id: "p1", p_to_slug: "chelsea", p_season: 3 });
  assert.equal(name(), "Vivek to chelsea"); s.wait();
  await s.history.write({ kind: "delete", table: "players", filters: [eq("id", "p2")] });
  assert.equal(name(), "Neerav deleted");
});
