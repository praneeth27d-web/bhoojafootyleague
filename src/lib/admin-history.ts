/**
 * Undo and redo for League Admin. Every save records the rows it changed, before and after. Undoing puts the old values
 * back, but only where nothing else has changed them since, so it never overwrites newer work.
 */
export type Row = Record<string, unknown>;
export type Filter = { op: "eq" | "in"; column: string; value: unknown };
export type Change = { table: string; key: string; before: Row | null; after: Row | null };
export type Entry = { id: number; changes: Change[] };
type Result = { data: Row[] | null; error: { message: string } | null };

/** The few database calls undo needs, so it can be tested without a database. */
export type Db = {
  select: (table: string, filters: Filter[]) => Promise<Result>;
  insert: (table: string, rows: Row[]) => Promise<Result>;
  update: (table: string, values: Row, filters: Filter[]) => Promise<Result>;
  upsert: (table: string, rows: Row[], onConflict: string) => Promise<Result>;
  remove: (table: string, filters: Filter[]) => Promise<Result>;
  rpc: (name: string, args: Row) => Promise<{ data: unknown; error: { message: string } | null }>;
};

const KEYS: Record<string, string[]> = { clubs: ["slug"], team_of_week_picks: ["season", "matchday", "slot"] };
const keysOf = (table: string) => KEYS[table] ?? ["id"];
export const rowKey = (table: string, row: Row) => keysOf(table).map((k) => String(row[k])).join("|");

/** Rows the database deletes along with another row. */
const CHILDREN: Record<string, { table: string; column: string }[]> = {
  matches: ["match_goals", "match_lineups", "match_cards", "match_penalty_events", "match_substitutions", "match_saves"].map((table) => ({ table, column: "match_id" })),
  players: [
    { table: "match_goals", column: "scorer_id" }, { table: "match_substitutions", column: "player_out_id" }, { table: "match_substitutions", column: "player_in_id" },
    ...["match_lineups", "match_cards", "match_penalty_events", "match_saves", "transfers", "season_rosters", "season_award_picks", "team_of_week_picks"].map((table) => ({ table, column: "player_id" })),
  ],
};
/** Rows that stay but lose their link to a deleted player. */
const UNLINKED: Record<string, { table: string; column: string }[]> = { players: [{ table: "matches", column: "potm_player_id" }, { table: "match_goals", column: "assist_id" }] };
/** Nothing in the database stops a season with matches from being deleted, so undo checks for itself. */
const SEASON_ROWS = ["matches", "transfers", "season_rosters", "club_fund_grants", "season_award_picks", "club_season_profiles"];
/** Tables that may not exist yet. */
const OPTIONAL = new Set(["team_of_week_picks"]);
/** Parents first: added in this order and removed in reverse. */
const ORDER = ["seasons", "clubs", "club_season_profiles", "players", "matches", "season_rosters", "match_lineups", "match_goals", "match_cards", "match_penalty_events", "match_substitutions", "match_saves", "transfers", "club_fund_grants", "season_award_picks", "team_of_week_picks"];
const place = (table: string) => { const at = ORDER.indexOf(table); return at < 0 ? ORDER.length : at; };

const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
const columnsChanged = (a: Row, b: Row) => [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((c) => c !== "updated_at" && !same(a[c], b[c]));
const CHUNK = 50;
const chunks = <T,>(list: T[]) => Array.from({ length: Math.ceil(list.length / CHUNK) }, (_, i) => list.slice(i * CHUNK, (i + 1) * CHUNK));

export function diffRows(table: string, before: Row[], after: Row[]): Change[] {
  const old = new Map(before.map((r) => [rowKey(table, r), r]));
  const now = new Map(after.map((r) => [rowKey(table, r), r]));
  return [...new Set([...old.keys(), ...now.keys()])].flatMap((key) => {
    const [b, a] = [old.get(key) ?? null, now.get(key) ?? null];
    return b && a && columnsChanged(b, a).length === 0 ? [] : [{ table, key, before: b, after: a }];
  });
}

/** Joins two steps of the same action: the first "before" and the last "after" of each row. */
export function mergeChanges(first: Change[], next: Change[]): Change[] {
  const merged = new Map(first.map((c) => [`${c.table}:${c.key}`, c]));
  for (const c of next) {
    const id = `${c.table}:${c.key}`;
    const earlier = merged.get(id);
    merged.set(id, earlier ? { ...c, before: earlier.before } : c);
  }
  return [...merged.values()].filter((c) => !(c.before === null && c.after === null) && !(c.before && c.after && columnsChanged(c.before, c.after).length === 0));
}

export type Write =
  | { kind: "insert"; table: string; rows: Row[] }
  | { kind: "update"; table: string; values: Row; filters: Filter[] }
  | { kind: "upsert"; table: string; rows: Row[]; onConflict: string }
  | { kind: "delete"; table: string; filters: Filter[] };

/** The most actions kept. Everything is forgotten when the page is closed or refreshed. */
const MOST_KEPT = 50;
/** Saves this close together came from one tap, such as a goal and the new score. */
const SAME_ACTION_MS = 300;

export type HistoryState = { undo: Entry[]; redo: Entry[]; busy: boolean; version: number };

export function createHistory(db: Db, clock: () => number = Date.now) {
  let state: HistoryState = { undo: [], redo: [], busy: false, version: 0 };
  const listeners = new Set<() => void>();
  const set = (next: Partial<HistoryState>) => { state = { ...state, ...next }; listeners.forEach((tell) => tell()); };
  let nextId = 1;
  let lastSaved = -Infinity;
  let running = 0;

  async function read(table: string, filters: Filter[]): Promise<Row[]> {
    const long = filters.find((f) => f.op === "in" && (f.value as unknown[]).length > CHUNK);
    if (long) return (await Promise.all(chunks(long.value as unknown[]).map((value) => read(table, filters.map((f) => (f === long ? { ...f, value } : f)))))).flat();
    const { data, error } = await db.select(table, filters);
    if (error) { if (OPTIONAL.has(table)) return []; throw new Error(error.message); }
    return data ?? [];
  }
  const byIds = (table: string, column: string, ids: unknown[]) => (ids.length ? read(table, [{ op: "in", column, value: ids }]) : Promise.resolve([]));
  const byKeys = async (table: string, rows: Row[]) => {
    const [first] = keysOf(table);
    const wanted = new Set(rows.map((r) => rowKey(table, r)));
    return (await byIds(table, first!, [...new Set(rows.map((r) => r[first!]))])).filter((r) => wanted.has(rowKey(table, r)));
  };
  const unique = (table: string, rows: Row[]) => [...new Map(rows.map((r) => [rowKey(table, r), r])).values()];

  function record(changes: Change[], joined: boolean) {
    if (changes.length === 0) return;
    const last = state.undo.at(-1);
    if (joined && last) {
      const merged = mergeChanges(last.changes, changes);
      set({ undo: merged.length ? [...state.undo.slice(0, -1), { ...last, changes: merged }] : state.undo.slice(0, -1), redo: [] });
    } else set({ undo: [...state.undo, { id: nextId++, changes }].slice(-MOST_KEPT), redo: [] });
  }

  /** Runs one save. If the rows can't be read, it still saves but can't be undone. */
  async function track<T extends { error: { message: string } | null }>(look: () => Promise<() => Promise<Change[]>>, save: () => Promise<T>): Promise<T> {
    const joined = running > 0 || clock() - lastSaved < SAME_ACTION_MS;
    running++;
    try {
      const after = await look().catch(() => null);
      const result = await save();
      if (!result.error) {
        const changes = after ? await after().catch(() => null) : null;
        // An action that can't be recorded also hides the older ones, or Undo would skip over it without saying so.
        if (changes) record(changes, joined && state.undo.length > 0); else set({ undo: [], redo: [] });
      }
      return result;
    } finally { running--; lastSaved = clock(); }
  }

  function write(w: Write): Promise<Result> {
    let saved: Row[] = [];
    const save = async () => {
      const result = w.kind === "insert" ? await db.insert(w.table, w.rows) : w.kind === "update" ? await db.update(w.table, w.values, w.filters) : w.kind === "upsert" ? await db.upsert(w.table, w.rows, w.onConflict) : await db.remove(w.table, w.filters);
      saved = result.data ?? [];
      return result;
    };
    // Adding a player or changing their value also changes their squad rows.
    const squadRows = (ids: unknown[]) => (w.table === "players" ? byIds("season_rosters", "player_id", ids) : Promise.resolve([]));
    return track(async () => {
      // New clubs have no DELETE policy: do not offer an undo that cannot succeed.
      if (w.table === "clubs" && w.kind === "insert") throw new Error("New clubs cannot be undone");
      if (w.kind === "insert") return async () => [...diffRows(w.table, [], saved), ...diffRows("season_rosters", [], await squadRows(saved.map((r) => r["id"])))];
      if (w.kind === "update") {
        const before = await read(w.table, w.filters);
        const squads = await squadRows(before.map((r) => r["id"]));
        return async () => [...diffRows(w.table, before.filter((b) => saved.some((s) => rowKey(w.table, s) === rowKey(w.table, b))), saved), ...diffRows("season_rosters", squads, await squadRows(before.map((r) => r["id"])))];
      }
      if (w.kind === "upsert") {
        const on = w.onConflict.split(",");
        const id = (r: Row) => on.map((c) => String(r[c])).join("|");
        const touched = new Set(w.rows.map(id));
        const before = (await byIds(w.table, on[0]!, [...new Set(w.rows.map((r) => r[on[0]!]))])).filter((r) => touched.has(id(r)));
        return async () => diffRows(w.table, before, saved);
      }
      const before = await read(w.table, w.filters);
      const ids = before.map((r) => r["id"]);
      const children = new Map<string, Row[]>();
      for (const { table, column } of CHILDREN[w.table] ?? []) children.set(table, unique(table, [...(children.get(table) ?? []), ...(await byIds(table, column, ids))]));
      const unlinked: { table: string; column: string; rows: Row[] }[] = [];
      for (const { table, column } of UNLINKED[w.table] ?? []) {
        const gone = new Set((children.get(table) ?? []).map((r) => rowKey(table, r)));
        unlinked.push({ table, column, rows: (await byIds(table, column, ids)).filter((r) => !gone.has(rowKey(table, r))) });
      }
      return async () => (saved.length === 0 ? [] : [
        ...diffRows(w.table, before, []),
        ...[...children].flatMap(([table, rows]) => diffRows(table, rows, [])),
        ...unlinked.flatMap(({ table, column, rows }) => diffRows(table, rows, rows.map((r) => ({ ...r, [column]: null })))),
      ]);
    }, save);
  }

  /** Transfers and loans change the transfer list, the season's squads and the players themselves. */
  function rpc(name: string, args: Row) {
    const people = [args["p_player_id"], args["p_swap_player_id"]].filter(Boolean);
    const look = () => Promise.all([
      read("transfers", [{ op: "eq", column: "player_id", value: args["p_player_id"] }]),
      read("season_rosters", [{ op: "eq", column: "season", value: args["p_season"] }]),
      byIds("players", "id", people),
    ]);
    return track(async () => {
      const before = await look();
      return async () => { const after = await look(); return ["transfers", "season_rosters", "players"].flatMap((table, i) => diffRows(table, before[i]!, after[i]!)); };
    }, () => db.rpc(name, args));
  }

  const expect = (result: Result, count: number) => {
    if (result.error) throw new Error(result.error.message);
    if ((result.data ?? []).length < count) throw new Error("The database didn't accept it. Check that you are signed in as the league admin.");
  };

  /** Moves the recorded rows from one side to the other. Rows already there are skipped, so a failed try can be repeated. */
  async function move(entry: Entry, direction: "undo" | "redo") {
    const steps = entry.changes.map((c) => ({ table: c.table, key: c.key, from: direction === "undo" ? c.after : c.before, to: direction === "undo" ? c.before : c.after }));
    const tables = [...new Set(steps.map((s) => s.table))];
    const now = new Map<string, Row>();
    for (const table of tables) for (const r of await byKeys(table, steps.filter((s) => s.table === table).map((s) => (s.from ?? s.to)!))) now.set(`${table}:${rowKey(table, r)}`, r);

    const changed = () => new Error(`This was changed again since, so ${direction === "undo" ? "undoing" : "redoing"} it would overwrite newer work. Nothing was changed.`);
    const add: Row[][] = ORDER.map(() => []);
    const drop: Row[][] = ORDER.map(() => []);
    const patch: { table: string; row: Row; values: Row }[] = [];
    for (const { table, key, from, to } of steps) {
      const current = now.get(`${table}:${key}`) ?? null;
      if (!from) {
        if (!current) add[place(table)]!.push(to!);
        else if (columnsChanged(current, to!).length > 0) throw changed();
      } else if (!to) {
        if (!current) continue;
        if (columnsChanged(current, from).length > 0) throw changed();
        drop[place(table)]!.push(current);
      } else {
        const columns = columnsChanged(from, to);
        if (!current) throw changed();
        if (columns.every((c) => same(current[c], to[c]))) continue;
        if (!columns.every((c) => same(current[c], from[c]))) throw changed();
        patch.push({ table, row: current, values: Object.fromEntries(columns.map((c) => [c, to[c] ?? null])) });
      }
    }

    // Never take something away that has gained goals, squads or matches of its own since.
    for (const [parent, links] of Object.entries(CHILDREN)) {
      const ids = drop[place(parent)]!.map((r) => r["id"]);
      for (const { table, column } of ids.length ? links : []) {
        const going = new Set(drop[place(table)]!.map((r) => rowKey(table, r)));
        if ((await byIds(table, column, ids)).some((r) => !going.has(rowKey(table, r)))) throw new Error("Something has been added to it since, so removing it would delete that too. Nothing was changed.");
      }
    }
    const seasons = drop[place("seasons")]!.map((r) => r["number"]);
    if (seasons.length) for (const table of SEASON_ROWS) if ((await byIds(table, "season", seasons)).length) throw new Error("This season has matches, squads or transfers now, so it can't be removed. Nothing was changed.");

    const matching = (table: string, row: Row): Filter[] => keysOf(table).map((column) => ({ op: "eq", column, value: row[column] }));
    for (let i = ORDER.length - 1; i >= 0; i--) {
      const table = ORDER[i]!;
      if (!drop[i]!.length) continue;
      if (keysOf(table).length > 1) { for (const row of drop[i]!) expect(await db.remove(table, matching(table, row)), 1); continue; }
      for (const part of chunks(drop[i]!)) expect(await db.remove(table, [{ op: "in", column: "id", value: part.map((r) => r["id"]) }]), part.length);
    }
    for (let i = 0; i < ORDER.length; i++) {
      const table = ORDER[i]!;
      for (const part of chunks(add[i]!)) expect(await db.insert(table, part), part.length);
      // The database gives a new player a squad row by itself; the recorded one goes back in its place.
      if (table === "players" && add[i]!.length) expect(await db.remove("season_rosters", [{ op: "in", column: "player_id", value: add[i]!.map((r) => r["id"]) }]), 0);
    }
    for (const { table, row, values } of patch.sort((a, b) => place(a.table) - place(b.table))) expect(await db.update(table, values, matching(table, row)), 1);
  }

  async function step(direction: "undo" | "redo"): Promise<{ entry: Entry | null; error: string | null }> {
    const entry = state[direction].at(-1);
    if (!entry || state.busy || running > 0) return { entry: null, error: null };
    set({ busy: true });
    try {
      await move(entry, direction);
      const other = direction === "undo" ? "redo" : "undo";
      set({ [direction]: state[direction].filter((e) => e !== entry), [other]: [...state[other], entry], busy: false, version: state.version + 1 });
      lastSaved = -Infinity;
      return { entry, error: null };
    } catch (err) {
      set({ busy: false });
      return { entry, error: err instanceof Error ? err.message : "That didn't work. Try again." };
    }
  }

  return {
    write, rpc,
    undo: () => step("undo"),
    redo: () => step("redo"),
    clear: () => set({ undo: [], redo: [] }),
    get: () => state,
    subscribe: (tell: () => void) => { listeners.add(tell); return () => { listeners.delete(tell); }; },
  };
}

type Names = { player: (id: unknown) => string; club: (slug: unknown) => string };

/** A short name for an action, such as "Goal by Vivek". */
export function describeEntry(entry: Entry, names: Names): string {
  const find = (table: string) => entry.changes.filter((c) => c.table === table);
  // Someone who was just deleted is only known from the recorded row.
  const player = (id: unknown) => { const row = find("players").map((c) => c.before ?? c.after).find((r) => r?.["id"] === id); return row ? String(row["name"]) : names.player(id); };
  const on = (c: Change) => (c.after ?? c.before)!;
  const versus = (r: Row) => `${names.club(r["home_slug"])} v ${names.club(r["away_slug"])}`;
  const removed = (c: Change) => (c.after ? "" : " removed");

  const season = find("seasons")[0];
  const branding = find("club_season_profiles")[0];
  if (branding) return `${on(branding)["name"]} · Season ${on(branding)["season"]} club branding`;
  if (season) return `Season ${on(season)["number"]} ${season.after ? "started" : "deleted"}`;
  const person = find("players").find((c) => !c.before || !c.after);
  if (person) return `${on(person)["name"]} ${person.after ? "added" : "deleted"}`;
  const fixture = find("matches").find((c) => !c.before || !c.after);
  if (fixture) return `${versus(on(fixture))} ${fixture.after ? "added" : "deleted"}`;
  const deal = find("transfers")[0];
  if (deal) {
    const who = player(on(deal)["player_id"]);
    return !deal.before ? (on(deal)["deal_type"] === "loan_return" ? `${who}'s loan ended` : `${who} to ${names.club(on(deal)["to_slug"])}`) : deal.after ? `${who}'s transfer fee` : `${who}'s transfer record removed`;
  }
  const goal = find("match_goals").find((c) => !c.before || !c.after);
  if (goal) return `Goal by ${player(on(goal)["scorer_id"])}${removed(goal)}`;
  const card = find("match_cards")[0];
  if (card) return `${on(card)["card_type"] === "yellow" ? "Yellow card" : "Red card"} for ${player(on(card)["player_id"])}${removed(card)}`;
  const penalty = find("match_penalty_events")[0];
  const save = find("match_saves")[0];
  if (save) return `Save by ${player(on(save)["player_id"])}${removed(save)}`;
  if (penalty) return `${{ earned: "Penalty earned", missed: "Penalty missed", saved: "Penalty saved", conceded: "Penalty given away" }[String(on(penalty)["event_type"])] ?? "Penalty"} (${player(on(penalty)["player_id"])})${removed(penalty)}`;
  const grant = find("club_fund_grants")[0];
  if (grant) return `₹${Number(on(grant)["amount_cr"])}cr for ${names.club(on(grant)["club_slug"])}${removed(grant)}`;
  if (find("season_award_picks").length) return "Award pick";
  if (find("team_of_week_picks").length) return "Team of the Week";
  if (find("match_lineups").length || find("match_substitutions").length) return "Lineup change";
  const match = find("matches")[0];
  if (match?.before && match.after) {
    const { before, after } = match;
    const what = !same(before["status"], after["status"]) ? (after["status"] === "live" ? "Kick-off" : after["status"] === "completed" ? "Full time" : "Match reopened")
      : !same(before["shootout"], after["shootout"]) ? "Shootout penalty" : !same(before["live_period"], after["live_period"]) ? "Half change" : "Match details";
    return `${what}: ${versus(after)}`;
  }
  const details = find("players")[0];
  if (details) return `${on(details)["name"]}'s details`;
  const squads = find("season_rosters");
  if (squads.length > 1) return "Hierarchy";
  if (squads[0]) return `${player(on(squads[0])["player_id"])}'s squad place${removed(squads[0])}`;
  return "Last change";
}
