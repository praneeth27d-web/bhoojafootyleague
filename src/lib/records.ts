import type { AwardKey } from "./awards";
import { AWARD_ORDER, AWARD_TITLES, type AwardWin } from "./award-history";
import { formatCr, marketValueAmount } from "./market-value";
import { calculatePlayerStatistics } from "./player-statistics";
import { SEASON_TEAM, type TotwPick } from "./team-of-week";
import type { SeasonRoster } from "./transfer-deals";

/** Season 1's stats are incomplete, so records start from Season 2 like the other all-season totals. */
export const RECORDS_FROM_SEASON = 2;

export type RecordScope = "season" | "all";
/** `season` is the season the record belongs to, or null for a total over every season. */
export type RecordEntry = { playerId: string; value: number; label: string; season: number | null };
/** Entries run from best to worst; everyone level with the first entry holds the record. */
export type LeagueRecord = { key: string; title: string; entries: RecordEntry[] };
export type RecordGroup = { title: string; records: LeagueRecord[] };

type Stats = ReturnType<typeof calculatePlayerStatistics> & { saves?: number | null };
type RecordPlayer = { id: string; market_value?: string | null; warnings?: number | null; matches_banned?: number | null };
export type RecordData = Omit<Parameters<typeof calculatePlayerStatistics>[1], "matches"> & {
  players: RecordPlayer[];
  matches: { id: string; season: number; status: string; potm_player_id: string | null }[];
  rosters?: SeasonRoster[] | undefined;
};

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const ranked = (entries: RecordEntry[]) => entries.filter((e) => e.value > 0).sort((a, b) => b.value - a.value || (a.season ?? 0) - (b.season ?? 0));
export const recordHolders = (record: LeagueRecord) => record.entries.filter((e) => e.value === record.entries[0]?.value);

/** Everyone in the top `count`, never cutting off a record holder. */
export const recordTop = (record: LeagueRecord, count = 5) => record.entries.slice(0, Math.max(count, recordHolders(record).length));

/** Player of the Match counts three times, as on the Awards page. */
const rating = (s: Stats) => s.potm * 3 + s.goals + s.assists;

export function buildRecords(data: RecordData, wins: AwardWin[], totw: TotwPick[], scope: RecordScope): RecordGroup[] {
  const matches = data.matches.filter((m) => m.season >= RECORDS_FROM_SEASON);
  const seasons = scope === "all" ? [null] : [...new Set(matches.map((m) => m.season))].sort((a, b) => a - b);
  const lines = data.players.flatMap((player) => seasons.map((season) => ({
    playerId: player.id,
    season,
    stats: calculatePlayerStatistics(player.id, { ...data, matches: season === null ? matches : matches.filter((m) => m.season === season) }) as Stats,
  })));
  const known = new Set(data.players.map((p) => p.id));

  const stat = (key: string, title: string, value: (s: Stats) => number, label: (n: number, s: Stats) => string): LeagueRecord => ({
    key, title, entries: ranked(lines.map((l) => ({ playerId: l.playerId, season: l.season, value: value(l.stats), label: label(value(l.stats), l.stats) }))),
  });
  const tally = (key: string, title: string, items: { playerId: string; season: number }[], label: (n: number) => string): LeagueRecord => {
    const counts = new Map<string, RecordEntry>();
    for (const item of items) {
      if (!known.has(item.playerId) || item.season < RECORDS_FROM_SEASON) continue;
      const season = scope === "all" ? null : item.season;
      const id = `${item.playerId}|${season}`;
      const value = (counts.get(id)?.value ?? 0) + 1;
      counts.set(id, { playerId: item.playerId, season, value, label: label(value) });
    }
    return { key, title, entries: ranked([...counts.values()]) };
  };

  const times = (n: number) => plural(n, "time");
  const count = (one: string, many?: string) => (n: number) => plural(n, one, many);

  // In one season an award's record is the biggest total that won it, so only decided awards count. The admin picks
  // Golden Glove and Golden Wall, which have no total; their record is how often they have been won.
  const winning = (award: AwardKey, value: (s: Stats) => number, label: (n: number, s: Stats) => string): LeagueRecord => {
    const record = stat(award, AWARD_TITLES[award], value, label);
    return { ...record, entries: record.entries.filter((e) => wins.some((w) => w.award === award && w.season === e.season && w.playerId === e.playerId)) };
  };
  const awards: LeagueRecord[] = scope === "season"
    ? [
        winning("tournament", rating, (n) => plural(n, "point")),
        winning("boot", (s) => s.goals, count("goal")),
        winning("playmaker", (s) => s.assists, count("assist")),
        winning("crown", (s) => s.goals + s.assists, (n) => `${n} G/A`),
        tally("awards", "Most awards won", wins, count("award")),
      ]
    : [
        tally("awards", "Most awards won", wins, count("award")),
        ...AWARD_ORDER.map((award) => tally(award, `Most ${AWARD_TITLES[award]} wins`, wins.filter((w) => w.award === award), count("win"))),
      ];

  // Market values are kept per season, so a player's highest value stays a record after it drops. Each player counts once.
  const playerById = new Map(data.players.map((p) => [p.id, p]));
  const rosters = (data.rosters ?? []).filter((r) => r.season >= RECORDS_FROM_SEASON);
  const latest = Math.max(0, ...rosters.map((r) => r.season));
  const values = rosters.flatMap((r) => {
    const player = playerById.get(r.player_id);
    const amount = player ? marketValueAmount(r.season === latest ? player.market_value ?? null : r.market_value ?? null) : -1;
    return amount > 0 ? [{ playerId: r.player_id, season: r.season, amount }] : [];
  });
  const highest = [...values.reduce((best, v) => {
    const current = best.get(v.playerId);
    return !current || v.amount > current.amount ? best.set(v.playerId, v) : best;
  }, new Map<string, (typeof values)[number]>()).values()];
  const money = (key: string, title: string, multiplier: number): LeagueRecord => ({
    key, title, entries: ranked(highest.map((v) => ({ playerId: v.playerId, season: v.season, value: v.amount, label: formatCr(v.amount * multiplier) }))),
  });

  const conversion = stat("penaltyConversion", "Best penalty conversion", (s) => s.penaltyConversion ?? 0, (n, s) => `${Number(n.toFixed(1))}% (${s.penaltyGoals} of ${s.penaltyGoals + s.penaltiesMissed})`);
  // With equal percentages, more penalties scored is the better record.
  const scored = (e: RecordEntry) => lines.find((l) => l.playerId === e.playerId && l.season === e.season)?.stats.penaltyGoals ?? 0;
  conversion.entries = conversion.entries.map((e) => ({ ...e, value: e.value + scored(e) / 1000 })).sort((a, b) => b.value - a.value);

  // Warnings and bans are one running number per player, with no season attached.
  const running = (key: string, title: string, value: (p: RecordPlayer) => number | null | undefined, label: (n: number) => string): LeagueRecord => ({
    key, title, entries: ranked(data.players.map((p) => ({ playerId: p.id, season: null, value: value(p) ?? 0, label: label(value(p) ?? 0) }))),
  });

  return [
    { title: "Awards", records: awards },
    { title: "Attacking", records: [
      stat("goals", "Most goals", (s) => s.goals, count("goal")),
      stat("assists", "Most assists", (s) => s.assists, count("assist")),
      stat("ga", "Most total G/A", (s) => s.goals + s.assists, (n) => `${n} G/A`),
    ] },
    { title: "Performance", records: [
      stat("appearances", "Most appearances", (s) => s.appearances, count("match", "matches")),
      stat("potm", "Most Player of the Match awards", (s) => s.potm, count("award")),
      tally("totw", "Most Team of the Week places", totw.filter((p) => p.matchday !== SEASON_TEAM).map((p) => ({ playerId: p.player_id, season: p.season })), times),
      stat("saves", "Most saves", (s) => s.saves ?? 0, count("save")),
    ] },
    { title: "Penalties", records: [
      stat("penaltyGoals", "Most penalty goals", (s) => s.penaltyGoals, count("penalty", "penalties")),
      stat("penaltiesEarned", "Most penalties earned", (s) => s.penaltiesEarned, count("penalty", "penalties")),
      stat("penaltiesMissed", "Most penalties missed", (s) => s.penaltiesMissed, count("penalty", "penalties")),
      conversion,
    ] },
    { title: "Value", records: [
      money("marketValue", "Highest market value", 1),
      money("releaseClause", "Highest release clause", 1.1),
    ] },
    { title: "Discipline", records: [
      stat("yellowCards", "Most yellow cards", (s) => s.yellowCards, count("card")),
      stat("redCards", "Most red cards", (s) => s.redCards, count("card")),
      stat("ownGoals", "Most own goals", (s) => s.ownGoals, count("own goal")),
      ...(scope === "all" ? [
        running("warnings", "Most warnings", (p) => p.warnings, count("warning")),
        running("matchesBanned", "Most matches banned", (p) => p.matches_banned, count("match", "matches")),
      ] : []),
    ] },
  ];
}

/** Every deal with a fee, from the most expensive down; the earlier deal comes first when fees are level. */
export function biggestTransfers<T extends { feeCr: number | null; date: string }>(transfers: T[], count = 10): T[] {
  return transfers.filter((t) => (t.feeCr ?? 0) > 0).sort((a, b) => (b.feeCr ?? 0) - (a.feeCr ?? 0) || a.date.localeCompare(b.date)).slice(0, count);
}
