import type { Match } from "./league";

type Fixture = Pick<Match, "status" | "date" | "homeSlug" | "awaySlug">;

/** The club's earliest match that has not kicked off yet, or null when it has none. */
export function nextMatch<M extends Fixture>(matches: M[], teamSlug: string): M | null {
  return (
    matches
      .filter((m) => m.status === "upcoming" && (m.homeSlug === teamSlug || m.awaySlug === teamSlug))
      .sort((a, b) => Date.parse(a.date) - Date.parse(b.date))[0] ?? null
  );
}
