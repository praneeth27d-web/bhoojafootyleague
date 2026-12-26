import { useSyncExternalStore } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { createHistory, type Db, type Filter, type Row, type Write } from "./admin-history";

const client = () => supabase as unknown as SupabaseClient;

/** Adds the filters to a Supabase query. */
function filtered<Q>(query: Q, filters: Filter[]): Q {
  return filters.reduce((q, f) => (f.op === "eq" ? (q as unknown as { eq: (c: string, v: unknown) => Q }).eq(f.column, f.value) : (q as unknown as { in: (c: string, v: unknown) => Q }).in(f.column, f.value)), query);
}

const db: Db = {
  select: async (table, filters) => await filtered(client().from(table).select("*"), filters),
  insert: async (table, rows) => await client().from(table).insert(rows).select("*"),
  update: async (table, values, filters) => await filtered(client().from(table).update(values), filters).select("*"),
  upsert: async (table, rows, onConflict) => await client().from(table).upsert(rows, { onConflict }).select("*"),
  remove: async (table, filters) => await filtered(client().from(table).delete(), filters).select("*"),
  rpc: async (name, args) => await client().rpc(name, args),
};

const history = createHistory(db);

/** A save that waits for its filters, then runs once when awaited, like a normal Supabase query. */
function pending(make: (filters: Filter[]) => Write) {
  const filters: Filter[] = [];
  let run: Promise<unknown> | null = null;
  const query = {
    eq(column: string, value: unknown) { filters.push({ op: "eq", column, value }); return query; },
    in(column: string, value: unknown) { filters.push({ op: "in", column, value }); return query; },
    select() { return query; },
    then(done?: (value: unknown) => unknown, failed?: (reason: unknown) => unknown) {
      run ??= history.write(make(filters));
      return run.then(done, failed);
    },
  };
  return query;
}

const list = (rows: Row | Row[]) => (Array.isArray(rows) ? rows : [rows]);

/**
 * Use this instead of `supabase` for every save in League Admin, so it can be undone. It supports insert, update,
 * upsert and delete with eq, in and select, plus rpc for transfers and loans. Reading still goes through `supabase`.
 */
export const adminDb = {
  from: ((table: string) => ({
    insert: (rows: Row | Row[]) => pending(() => ({ kind: "insert", table, rows: list(rows) })),
    update: (values: Row) => pending((filters) => ({ kind: "update", table, values, filters })),
    upsert: (rows: Row | Row[], { onConflict }: { onConflict: string }) => pending(() => ({ kind: "upsert", table, rows: list(rows), onConflict })),
    delete: () => pending((filters) => ({ kind: "delete", table, filters })),
  })) as unknown as typeof supabase.from,
  rpc: ((name: string, args: Row) => history.rpc(name, args)) as unknown as typeof supabase.rpc,
};

export const adminHistory = history;
export const useAdminHistory = () => useSyncExternalStore(history.subscribe, history.get, history.get);
