import { defensiveRecord, tournamentScore } from "./awards";
import { marketValueAmount } from "./market-value";
import type { Match, Player } from "./league";

export type Line = "GK" | "DEF" | "MID" | "FWD" | "ANY";
export type BestLineup = {
  formation: string;
  /** The goalkeeper, or null when the club has nobody to put there. */
  goalkeeper: Player | null;
  /** Outfield rows from defence to attack; null marks a place the squad is too small to fill. */
  rows: (Player | null)[][];
  bench: Player[];
  /** False before the club's first completed match of the season, when only positions and market values can decide. */
  usesStats: boolean;
};

const DEFAULT_FORMATION = "2-2";

export function formationCounts(formation: string): number[] {
  const counts = formation.match(/\d+/g)?.map(Number).filter((n) => n > 0) ?? [];
  return counts.reduce((sum, n) => sum + n, 0) === 4 ? counts : [2, 2];
}

/** The formation a club has used most in completed matches; the latest one wins a tie. Null when it has none. */
export function mostUsedFormation(matches: Match[], teamSlug: string): string | null {
  const used = matches
    .filter((m) => m.status === "completed" && m.lineups.length > 0 && (m.homeSlug === teamSlug || m.awaySlug === teamSlug))
    .sort((a, b) => Date.parse(b.date) - Date.parse(a.date))
    .map((m) => (m.homeSlug === teamSlug ? m.homeFormation : m.awayFormation));
  const counts = new Map<string, number>();
  for (const formation of used) counts.set(formation, (counts.get(formation) ?? 0) + 1);
  // Map keeps insertion order (newest first), so a strict comparison lets the latest formation win a tie.
  let best: string | null = null;
  for (const [formation, count] of counts) if (best === null || count > (counts.get(best) ?? 0)) best = formation;
  return best;
}

/** This season's most used formation, else the one from the club's most recent season, else 2-2. */
export function formationForSeason(matches: Match[], teamSlug: string, season: number): string {
  const seasons = [...new Set(matches.filter((m) => m.season <= season).map((m) => m.season))].sort((a, b) => b - a);
  for (const s of seasons) {
    const formation = mostUsedFormation(matches.filter((m) => m.season === s), teamSlug);
    if (formation) return formation;
  }
  return DEFAULT_FORMATION;
}

/** Which line a player's position text belongs to. */
export function playerLine(position: string | null): Line {
  const text = (position ?? "").trim().toUpperCase();
  if (/^(GK|GOAL)/.test(text)) return "GK";
  if (/^(CB|LB|RB|LWB|RWB|SW|DEF)/.test(text)) return "DEF";
  if (/^(CDM|DM|CM|CAM|AM|LM|RM|MID)/.test(text)) return "MID";
  if (/^(ST|CF|SS|LW|RW|FW|STR|WING|ATT)/.test(text)) return "FWD";
  return "ANY";
}

const depth: Record<"DEF" | "MID" | "FWD", number> = { DEF: 0, MID: 1, FWD: 2 };

/** How well a player suits an outfield line: their own line, the next one, or further away. */
function fit(player: Line, slot: Line): number {
  if (player === "ANY" || slot === "ANY") return player === "GK" ? 0.3 : 0.8;
  if (player === "GK" || slot === "GK") return 0.3;
  return [1, 0.7, 0.4][Math.abs(depth[player] - depth[slot])] ?? 0.4;
}

const sideOf = (position: string | null) => (/^L/i.test((position ?? "").trim()) ? -1 : /^R/i.test((position ?? "").trim()) ? 1 : 0);

/**
 * Picks a club's best five for a season and arranges them in the formation. Players are rated on Player of the Match
 * awards, goals, assists, saves, clean sheets and appearances, weighted by how well the place suits their position;
 * market value only settles close calls. The goalkeeper is always someone who keeps goal, when the club has one.
 */
export function bestLineup(squad: Player[], matches: Match[], teamSlug: string, season: number): BestLineup {
  const formation = formationForSeason(matches, teamSlug, season);
  const counts = formationCounts(formation);
  const played = matches.filter((m) => m.season === season && m.status === "completed");
  const usesStats = played.some((m) => m.homeSlug === teamSlug || m.awaySlug === teamSlug);

  const rated = squad.map((player) => {
    const line = playerLine(player.position);
    const goal = defensiveRecord(player.id, played, true);
    const all = defensiveRecord(player.id, played, false);
    const value = Math.max(0, marketValueAmount(player.marketValue)) / 1_000_000_000;
    // Without any results, market value is the only measure of quality, so it has to outweigh a perfect position.
    const base = usesStats ? 1 + value + player.appearances * 0.5 : value * 10 + 0.01;
    return {
      player,
      line,
      keeps: goal.played > 0 || line === "GK",
      inGoal: base + goal.played * 2 + goal.cleanSheets * 3 + (player.saves ?? 0) * 0.5 + (line === "GK" ? 1 : 0),
      outfield: base + tournamentScore(player),
      cleanSheets: all.cleanSheets,
    };
  });
  type Rated = (typeof rated)[number];

  const slots: Line[] = ["GK", ...counts.flatMap((n, row) => Array<Line>(n).fill(counts.length === 1 ? "ANY" : row === 0 ? "DEF" : row === counts.length - 1 ? "FWD" : "MID"))];
  // With no regular keeper, fall back to players who have started in goal in any earlier match.
  if (!rated.some((r) => r.keeps)) {
    const hasStartedInGoal = (id: string) => matches.some((m) => m.status === "completed" && m.season <= season && m.lineups.some((l) => l.playerId === id && l.role === "starter" && l.positionIndex === 0));
    for (const r of rated) r.keeps = hasStartedInGoal(r.player.id);
  }
  const hasKeeper = rated.some((r) => r.keeps);
  const score = (r: Rated, slot: Line) => {
    if (slot === "GK") return r.keeps ? r.inGoal : 0.1;
    return (r.outfield + (slot === "DEF" ? r.cleanSheets * 2 : 0)) * fit(r.line, slot);
  };
  // Every keeper plus the strongest others is plenty to choose from, and keeps the search quick for any squad size.
  const strongest = [...rated].sort((a, b) => b.outfield - a.outfield).slice(0, 10);
  const pool = rated.filter((r) => strongest.includes(r) || (r.keeps && (r.line === "GK" || !strongest.some((s) => s.keeps))));
  let gaps = Math.max(0, slots.length - pool.length);

  let best: (Rated | null)[] = slots.map(() => null);
  let bestScore = -1;
  const chosen: (Rated | null)[] = [];
  const used = new Set<Rated>();
  const search = (total: number) => {
    const slot = slots[chosen.length];
    if (slot === undefined) {
      if (total > bestScore) { bestScore = total; best = [...chosen]; }
      return;
    }
    for (const r of pool) {
      if (used.has(r) || (slot === "GK" && hasKeeper && !r.keeps)) continue;
      used.add(r); chosen.push(r);
      search(total + score(r, slot));
      chosen.pop(); used.delete(r);
    }
    // A squad smaller than five leaves outfield places empty, never the goal.
    if (gaps > 0 && (slot !== "GK" || pool.length === 0)) {
      gaps--; chosen.push(null);
      search(total);
      chosen.pop(); gaps++;
    }
  };
  search(0);

  const starters = best.slice(1).map((r) => r?.player ?? null);
  let offset = 0;
  const rows = counts.map((n) => {
    const row = starters.slice(offset, offset + n);
    offset += n;
    return row.sort((a, b) => sideOf(a?.position ?? null) - sideOf(b?.position ?? null));
  });
  const picked = new Set(best.flatMap((r) => (r ? [r.player.id] : [])));
  const bench = rated.filter((r) => !picked.has(r.player.id)).sort((a, b) => b.outfield - a.outfield || a.player.name.localeCompare(b.player.name)).map((r) => r.player);
  return { formation, goalkeeper: best[0]?.player ?? null, rows, bench, usesStats };
}
