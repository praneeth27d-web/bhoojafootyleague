import type { Match } from "./league";
import { completedTeamMatches, teamResult } from "./team-form";

/** One performance: who did it, how much, and the match it happened in (null for a run of matches). */
export type RecordEntry = {
  key: string;
  /** Player id or club slug, depending on the record. */
  holder: string;
  clubSlug: string | null;
  value: number;
  label: string;
  detail: string;
  matchId: string | null;
};
/** Entries run from best to worst; everyone level with the first entry holds the record. */
export type LeagueRecord = { key: string; title: string; entries: RecordEntry[] };

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
export const recordHolders = (record: LeagueRecord) => record.entries.filter((e) => e.value === record.entries[0]?.value);
/** The best `count` performances, never cutting off a record holder. */
export const recordTop = (record: LeagueRecord, count = 5) => record.entries.slice(0, Math.max(count, recordHolders(record).length));

const played = (matches: Match[]) => matches
  .filter((m) => m.status === "completed" && m.homeGoals != null && m.awayGoals != null)
  .sort((a, b) => Date.parse(a.date) - Date.parse(b.date));

const when = (m: Match) => `Season ${m.season} · ${m.round || `Matchday ${m.matchday}`}`;
/** The score from one club's side, e.g. "17–3 v Arsenal". */
function scoreline(m: Match, slug: string, teamName: (slug: string) => string) {
  const home = m.homeSlug === slug;
  return `${home ? m.homeGoals : m.awayGoals}–${home ? m.awayGoals : m.homeGoals} v ${teamName(home ? m.awaySlug : m.homeSlug)}`;
}

/** Unbroken runs of wins for one club, in date order. A run carries on from one season into the next. */
export function winningRuns(matches: Match[], slug: string): Match[][] {
  const runs: Match[][] = [];
  let run: Match[] = [];
  for (const m of completedTeamMatches(matches, slug).reverse()) {
    if (teamResult(m, slug) === "W") run.push(m);
    else { if (run.length > 0) runs.push(run); run = []; }
  }
  if (run.length > 0) runs.push(run);
  return runs;
}

type Move = { playerId: string; swapPlayerId: string | null; fromSlug: string | null; toSlug: string; date: string };
export type ClubOn = (playerId: string, date: string) => string | null;

/** Works out a player's club on a date from the transfers, for matches with no lineup saved. */
export function clubFinder(transfers: Move[], rosters: { season: number; player_id: string; team_slug: string }[]): ClubOn {
  const day = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(iso));
  return (playerId, date) => {
    const moves = transfers
      .flatMap((t): { date: string; from: string | null; to: string | null }[] => (t.playerId === playerId ? [{ date: t.date, from: t.fromSlug, to: t.toSlug }] : t.swapPlayerId === playerId ? [{ date: t.date, from: t.toSlug, to: t.fromSlug }] : []))
      .sort((a, b) => a.date.localeCompare(b.date));
    const next = moves.find((m) => m.date >= day(date));
    if (next) return next.from;
    if (moves.length > 0) return moves.at(-1)!.to;
    return rosters.filter((r) => r.player_id === playerId).sort((a, b) => a.season - b.season)[0]?.team_slug ?? null;
  };
}

/** Every club's records, or one club's own when `club` is given. */
export function clubRecords(matches: Match[], teamName: (slug: string) => string, club: string | null = null): LeagueRecord[] {
  const sides = played(matches).flatMap((m) => [
    { m, slug: m.homeSlug, scored: m.homeGoals!, conceded: m.awayGoals! },
    { m, slug: m.awaySlug, scored: m.awayGoals!, conceded: m.homeGoals! },
  ]).filter((s) => club === null || s.slug === club);
  const entry = (s: (typeof sides)[number], value: number, label: string): RecordEntry => ({
    key: `${s.m.id}-${s.slug}`, holder: s.slug, clubSlug: s.slug, value, label, detail: `${scoreline(s.m, s.slug, teamName)} · ${when(s.m)}`, matchId: s.m.id,
  });
  const slugs = [...new Set(sides.map((s) => s.slug))];

  return [
    {
      key: "biggestWin", title: "Biggest win",
      // With the same winning margin, the match with more goals is listed first but the record is shared.
      entries: sides.filter((s) => s.scored > s.conceded).sort((a, b) => (b.scored - b.conceded) - (a.scored - a.conceded) || b.scored - a.scored)
        .map((s) => entry(s, s.scored - s.conceded, `${s.scored}–${s.conceded}`)),
    },
    {
      key: "winningStreak", title: "Longest winning streak",
      entries: slugs.flatMap((slug) => {
        const latest = completedTeamMatches(matches, slug)[0]?.id;
        return winningRuns(matches, slug).filter((run) => run.length > 1).map((run) => {
          const first = run[0]!, last = run.at(-1)!;
          const seasons = first.season === last.season ? `Season ${first.season}` : `Seasons ${first.season}–${last.season}`;
          return { key: `${slug}-${first.id}`, holder: slug, clubSlug: slug, value: run.length, label: plural(run.length, "win"), detail: `${seasons}${last.id === latest ? " · Still going" : ""}`, matchId: null };
        });
      }).sort((a, b) => b.value - a.value),
    },
    {
      key: "mostGoals", title: "Most goals scored in a single match",
      entries: sides.filter((s) => s.scored > 0).sort((a, b) => b.scored - a.scored).map((s) => entry(s, s.scored, plural(s.scored, "goal"))),
    },
  ];
}

/**
 * The best single-match performances. For one club, only what players did for that club counts, and the club's
 * all-time top scorer, top assister and most saves come first.
 */
export function playerRecords(matches: Match[], teamName: (slug: string) => string, clubOn: ClubOn, club: string | null = null): LeagueRecord[] {
  // Replacement appearances and own goals don't count towards a player's stats anywhere on the site.
  const lines = played(matches).flatMap((m) => {
    const totals = new Map<string, { goals: number; assists: number; saves: number; club: string | null }>();
    const replacements = new Set(m.lineups.filter((l) => l.isReplacement).map((l) => l.playerId));
    const line = (id: string) => {
      const current = totals.get(id);
      if (current) return current;
      const side = m.lineups.find((l) => l.playerId === id)?.side;
      // The lineup says who a player played for that day. Season 1 has none, so the transfer dates decide there.
      const known = side ? (side === "home" ? m.homeSlug : m.awaySlug) : clubOn(id, m.date);
      const slug = known === m.homeSlug || known === m.awaySlug ? known : null;
      const created = { goals: 0, assists: 0, saves: 0, club: slug };
      totals.set(id, created);
      return created;
    };
    for (const g of m.goals) {
      if (g.isOwnGoal) continue;
      if (!replacements.has(g.scorerId)) line(g.scorerId).goals += 1;
      if (g.assistId && !replacements.has(g.assistId)) line(g.assistId).assists += 1;
    }
    for (const l of m.lineups) if (l.saves && !l.isReplacement) line(l.playerId).saves += l.saves;
    return [...totals].map(([id, t]) => ({ m, id, ...t }));
  }).filter((l) => club === null || l.club === club);
  const record = (key: string, title: string, value: (l: (typeof lines)[number]) => number, label: (n: number) => string): LeagueRecord => ({
    key, title,
    entries: lines.filter((l) => value(l) > 0).sort((a, b) => value(b) - value(a)).map((l) => ({
      key: `${l.m.id}-${l.id}`, holder: l.id, clubSlug: l.club, value: value(l), label: label(value(l)),
      detail: `${l.club ? scoreline(l.m, l.club, teamName) : `${teamName(l.m.homeSlug)} ${l.m.homeGoals}–${l.m.awayGoals} ${teamName(l.m.awaySlug)}`} · ${when(l.m)}`, matchId: l.m.id,
    })),
  });
  const allTime = (key: string, title: string, value: (l: (typeof lines)[number]) => number, word: string): LeagueRecord => {
    const totals = new Map<string, { value: number; seasons: number[] }>();
    for (const l of lines) {
      if (value(l) === 0) continue;
      const total = totals.get(l.id) ?? { value: 0, seasons: [] };
      totals.set(l.id, { value: total.value + value(l), seasons: [...total.seasons, l.m.season] });
    }
    return {
      key, title,
      entries: [...totals].map(([id, t]) => {
        const first = Math.min(...t.seasons), last = Math.max(...t.seasons);
        return { key: id, holder: id, clubSlug: club, value: t.value, label: plural(t.value, word), detail: first === last ? `Season ${first}` : `Seasons ${first}–${last}`, matchId: null };
      }).sort((a, b) => b.value - a.value),
    };
  };
  return [
    ...(club === null ? [] : [
      allTime("allTimeGoals", "All-time top scorer", (l) => l.goals, "goal"),
      allTime("allTimeAssists", "All-time top assister", (l) => l.assists, "assist"),
      allTime("allTimeSaves", "All-time most saves", (l) => l.saves, "save"),
    ]),
    record("goals", "Most goals in a match", (l) => l.goals, (n) => plural(n, "goal")),
    record("assists", "Most assists in a match", (l) => l.assists, (n) => plural(n, "assist")),
    record("ga", "Most G/A in a match", (l) => l.goals + l.assists, (n) => `${n} G/A`),
    record("saves", "Most saves in a match", (l) => l.saves, (n) => plural(n, "save")),
  ];
}

/** Every deal with a fee, from the most expensive down; the earlier deal comes first when fees are level. */
export function biggestTransfers<T extends { feeCr: number | null; date: string; fromSlug: string | null; toSlug: string }>(transfers: T[], club: string | null = null, count = 10): T[] {
  return transfers.filter((t) => (t.feeCr ?? 0) > 0 && (club === null || t.fromSlug === club || t.toSlug === club)).sort((a, b) => (b.feeCr ?? 0) - (a.feeCr ?? 0) || a.date.localeCompare(b.date)).slice(0, count);
}
