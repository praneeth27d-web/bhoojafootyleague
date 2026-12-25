import type { AwardWin } from "./award-history";
import type { Match } from "./league";
import { marketValueAmount } from "./market-value";

export type RankedPlayer = { id: string; name: string; slug: string; teamSlug: string; inSquad: boolean; marketValue: string | null; position: string | null };
export type RankingTransfer = { id: string; playerId: string; fromSlug: string | null; toSlug: string; date: string; dealType: string; swapPlayerId: string | null };
export type RankingData = {
  season: number;
  clubs: string[];
  /** The season's players at their club today. */
  players: RankedPlayer[];
  /** The season's transfers, newest first. */
  transfers: RankingTransfer[];
  /** Matches from every season. */
  matches: Match[];
  awards: AwardWin[];
  /** Medals each club won in earlier seasons. */
  trophies: Map<string, { gold: number[]; silver: number[]; bronze: number[] }>;
};

export const FACTORS = ["value", "results", "players", "table", "honours", "depth"] as const;
export type Factor = (typeof FACTORS)[number];
export const FACTOR_LABELS: Record<Factor, string> = {
  value: "Squad value",
  results: "Results",
  players: "Player performances",
  table: "League points",
  honours: "Awards and trophies",
  depth: "Squad depth",
};
/** How much each part counts. League points grow from nothing as the season's matches are played. */
const WEIGHTS: Record<Factor, number> = { value: 40, results: 25, players: 15, table: 10, honours: 5, depth: 5 };
const MATCHES_FOR_FULL_TABLE_WEIGHT = 5;
/** Smallest spread between clubs worth stretching, so tiny differences don't decide a part. */
const MIN_SPREAD: Record<Factor, number> = { value: 2, results: 0.12, players: 0.25, table: 0.4, honours: 1, depth: 0.12 };

export type ClubRating = {
  slug: string;
  rank: number;
  rating: number;
  /** 1 to 99 for each part; 60 is the league average. Null when there is nothing to judge yet. */
  scores: Record<Factor, number | null>;
  squad: RankedPlayer[];
  canFieldTeam: boolean;
};
export type RankingUpdate = {
  day: string;
  signings: { club: string; from: string | null; players: RankedPlayer[] }[];
  matches: Match[];
  moves: { slug: string; from: number; to: number }[];
};
export type PowerRankings = { clubs: (ClubRating & { change: number })[]; updates: RankingUpdate[]; latest: string | null };

const mean = (values: number[]) => (values.length ? values.reduce((sum, v) => sum + v, 0) / values.length : 0);
const crores = (player: RankedPlayer) => Math.max(0, marketValueAmount(player.marketValue)) / 10_000_000;
const dayFormat = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" });
export const matchDay = (match: Pick<Match, "date">) => dayFormat.format(new Date(match.date));
const finished = (m: Match) => m.status === "completed" && m.homeGoals != null && m.awayGoals != null;
const DEFENDERS = /^(GK|CB|LB|RB|LWB|RWB|CDM)$/i;

/** Each player's club at the end of a day, found by undoing every later transfer. */
export function squadsOn(day: string, players: RankedPlayer[], transfers: RankingTransfer[]): Map<string, string | null> {
  const club = new Map<string, string | null>(players.map((p) => [p.id, p.inSquad ? p.teamSlug : null]));
  for (const t of transfers) {
    if (t.date <= day) continue;
    if (club.has(t.playerId)) club.set(t.playerId, t.fromSlug);
    if (t.swapPlayerId && club.has(t.swapPlayerId)) club.set(t.swapPlayerId, t.toSlug);
  }
  return club;
}

/** A player's contribution per match from everything recorded about them. Replacement games don't count, as in Player Stats. */
function performance(playerId: string, position: string | null, matches: Match[], season: number, usual: { conceded: number; points: number }) {
  let points = 0;
  let weight = 0;
  for (const m of matches) {
    const entry = m.lineups.find((l) => l.playerId === playerId);
    if (!entry || entry.isReplacement || !entry.played) continue;
    if (m.goals.length === 0 && m.homeGoals! + m.awayGoals! > 0) continue;
    const w = m.season === season ? 1 : 0.6;
    const count = <T,>(list: T[], test: (item: T) => boolean) => list.filter(test).length;
    let p = count(m.goals, (g) => g.scorerId === playerId && !g.isOwnGoal) + 0.8 * count(m.goals, (g) => g.assistId === playerId && !g.isOwnGoal);
    p -= 0.5 * count(m.goals, (g) => g.scorerId === playerId && g.isOwnGoal);
    p += m.potmId === playerId ? 2 : 0;
    p += 0.5 * count(m.penaltyEvents, (e) => e.playerId === playerId && e.eventType === "earned") - 0.5 * count(m.penaltyEvents, (e) => e.playerId === playerId && e.eventType === "missed");
    p -= 0.2 * count(m.cards, (c) => c.playerId === playerId && c.cardType === "yellow") + 0.8 * count(m.cards, (c) => c.playerId === playerId && c.cardType !== "yellow");
    p += 0.25 * ((entry as { saves?: number | null }).saves ?? 0);
    if (position && DEFENDERS.test(position)) {
      const conceded = entry.side === "home" ? m.awayGoals! : m.homeGoals!;
      p += Math.max(-1.5, Math.min(1.5, (usual.conceded - conceded) * 0.25));
    }
    points += w * p;
    weight += w;
  }
  // Two imaginary average games keep one great match from deciding everything, and place players without any.
  return (points + 2 * usual.points) / (weight + 2);
}

/** How good a result was, from -1 to 1: winning matters most, then the margin. */
function resultFor(m: Match, slug: string) {
  const margin = (m.homeGoals! - m.awayGoals!) * (m.homeSlug === slug ? 1 : -1);
  const pens = m.shootout?.length && margin === 0 ? m.shootout.reduce((sum, k) => sum + (k.scored ? ((k.side === "home") === (m.homeSlug === slug) ? 1 : -1) : 0), 0) : 0;
  return 0.6 * Math.sign(margin) + 0.4 * Math.max(-1, Math.min(1, margin / 8)) + 0.2 * Math.sign(pens);
}

/** Every club's rating at the end of a day. An empty day means before the season's first transfer or match. */
export function rateClubs(data: RankingData, day: string): ClubRating[] {
  const { season, clubs } = data;
  const clubOf = squadsOn(day, data.players, data.transfers);
  const played = data.matches
    .filter((m) => finished(m) && (m.season === season - 1 || (m.season === season && matchDay(m) <= day)))
    .sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
  const involving = (slug: string) => played.filter((m) => m.homeSlug === slug || m.awaySlug === slug);
  const usual = { conceded: mean(played.flatMap((m) => [m.homeGoals!, m.awayGoals!])), points: 0.8 };
  const strength = new Map(clubs.map((slug) => [slug, mean(involving(slug).map((m) => resultFor(m, slug)))]));

  const raw = clubs.map((slug) => {
    const squad = data.players.filter((p) => clubOf.get(p.id) === slug).sort((a, b) => crores(b) - crores(a) || a.name.localeCompare(b.name));
    const ids = new Set(squad.map((p) => p.id));
    const values = squad.map(crores);
    const games = involving(slug);

    // Last season's results only say something about the players who are still here.
    const lastSeason = games.filter((m) => m.season < season).flatMap((m) => m.lineups.filter((l) => l.played && !l.isReplacement && (l.side === "home" ? m.homeSlug : m.awaySlug) === slug));
    const stayed = lastSeason.length ? lastSeason.filter((l) => ids.has(l.playerId)).length / lastSeason.length : 0;
    let resultSum = 0;
    let resultWeight = 0;
    games.forEach((m, index) => {
      const w = 0.88 ** index * (m.season === season ? 1 : 0.8 * stayed);
      const opponent = m.homeSlug === slug ? m.awaySlug : m.homeSlug;
      resultSum += w * (resultFor(m, slug) + 0.3 * (strength.get(opponent) ?? 0));
      resultWeight += w;
    });

    const best = squad.map((p) => performance(p.id, p.position, played, season, usual)).sort((a, b) => b - a).slice(0, 5);
    const league = games.filter((m) => m.season === season && !m.round);
    const points = league.reduce((sum, m) => sum + (Math.sign(resultFor(m, slug)) > 0 && m.homeGoals !== m.awayGoals ? 3 : m.homeGoals === m.awayGoals ? 1 : 0), 0);
    const medals = data.trophies.get(slug);
    const honours = data.awards.filter((w) => w.season < season && ids.has(w.playerId)).reduce((sum, w) => sum + (w.award === "tournament" ? 3 : 1.5), 0)
      + (medals ? stayed * (3 * medals.gold.filter((s) => s < season).length + 2 * medals.silver.filter((s) => s < season).length + medals.bronze.filter((s) => s < season).length) : 0);
    return {
      slug, squad, leaguePlayed: league.length,
      factors: {
        value: squad.length ? 0.6 * mean([...values, 0, 0, 0, 0, 0].slice(0, 5)) + 0.4 * mean(values) : 0,
        // One imaginary draw steadies clubs with little to go on.
        results: games.length ? resultSum / (resultWeight + 1) : null,
        players: best.length ? mean(best) : null,
        table: league.length ? points / league.length : null,
        honours,
        depth: Math.min(squad.length, 8) / 8 + (squad.some((p) => /^GK$/i.test(p.position ?? "")) ? 0.2 : 0),
      } satisfies Record<Factor, number | null>,
    };
  });

  const scaled = new Map<Factor, (value: number | null) => number | null>();
  for (const factor of FACTORS) {
    const values = raw.map((c) => c.factors[factor]).filter((v): v is number => v !== null);
    const middle = mean(values);
    const spread = Math.max(MIN_SPREAD[factor], Math.sqrt(mean(values.map((v) => (v - middle) ** 2))));
    scaled.set(factor, (value) => (value === null ? null : (value - middle) / spread));
  }
  const tableWeight = WEIGHTS.table * Math.min(1, mean(raw.map((c) => c.leaguePlayed)) / MATCHES_FOR_FULL_TABLE_WEIGHT);

  return raw
    .map((club) => {
      const canFieldTeam = club.squad.length >= 5;
      let total = 0;
      let weight = 0;
      const scores = {} as Record<Factor, number | null>;
      for (const factor of FACTORS) {
        const z = scaled.get(factor)!(club.factors[factor]);
        scores[factor] = z === null ? null : Math.round(Math.max(1, Math.min(99, 60 + 20 * z)));
        if (z === null) continue;
        const w = factor === "table" ? tableWeight : WEIGHTS[factor];
        total += w * z;
        weight += w;
      }
      const rating = Math.max(1, Math.min(99, 60 + 20 * (weight ? total / weight : 0) - (canFieldTeam ? 0 : 15)));
      return { slug: club.slug, rank: 0, rating, scores, squad: club.squad, canFieldTeam };
    })
    .sort((a, b) => b.rating - a.rating || a.slug.localeCompare(b.slug))
    .map((club, index) => ({ ...club, rank: index + 1 }));
}

/** Today's ranking, how it changed on the last day something happened, and every update of the season, newest first. */
export function powerRankings(data: RankingData): PowerRankings {
  const games = data.matches.filter((m) => m.season === data.season && finished(m));
  const days = [...new Set([...data.transfers.map((t) => t.date), ...games.map(matchDay)])].sort();
  const snapshots = ["", ...days].map((day) => rateClubs(data, day));
  const byId = new Map(data.players.map((p) => [p.id, p]));

  const updates = days.map((day, index): RankingUpdate => {
    const before = snapshots[index]!;
    const after = snapshots[index + 1]!;
    // Compare squads, so a player who left and came back on the same day isn't listed.
    const [was, is] = [squadsOn(index === 0 ? "" : days[index - 1]!, data.players, data.transfers), squadsOn(day, data.players, data.transfers)];
    const signings = new Map<string, RankingUpdate["signings"][number]>();
    for (const [id, club] of is) {
      const from = was.get(id) ?? null;
      if (!club || club === from) continue;
      const key = `${from}>${club}`;
      signings.set(key, { club, from, players: [...(signings.get(key)?.players ?? []), byId.get(id)!] });
    }
    return {
      day,
      signings: [...signings.values()],
      matches: games.filter((m) => matchDay(m) === day),
      moves: after.flatMap((c) => {
        const from = before.find((b) => b.slug === c.slug)!.rank;
        return from === c.rank ? [] : [{ slug: c.slug, from, to: c.rank }];
      }),
    };
  }).reverse();

  const moved = new Map((updates[0]?.moves ?? []).map((m) => [m.slug, m.from - m.to]));
  return { clubs: snapshots.at(-1)!.map((c) => ({ ...c, change: moved.get(c.slug) ?? 0 })), updates, latest: days.at(-1) ?? null };
}

const STRENGTHS: Record<Factor, string> = { value: "the most valuable squad", results: "the best results", players: "the best performing players", table: "the most league points", honours: "the most awards and trophies", depth: "the deepest squad" };
const POINTS: Record<Factor, string> = { value: "squad value", results: "results", players: "player performances", table: "league points", honours: "awards and trophies", depth: "squad depth" };

/** One plain sentence on why a club is where it is. */
export function explainRating(club: ClubRating, all: ClubRating[]): string {
  if (!club.canFieldTeam) return `Only ${club.squad.length} ${club.squad.length === 1 ? "player" : "players"}, so they can't field five yet.`;
  const judged = FACTORS.filter((f) => club.scores[f] !== null).sort((a, b) => club.scores[b]! - club.scores[a]!);
  const best = judged[0];
  const worst = judged.at(-1);
  if (!best || !worst) return "Nothing to judge yet.";
  const leads = FACTORS.filter((f) => club.scores[f] !== null && club.scores[f]! > 60 && all.every((other) => other.slug === club.slug || (other.scores[f] ?? 0) < club.scores[f]!));
  const good = leads[0] ? `Has ${STRENGTHS[leads[0]]}${leads[1] ? ` and ${STRENGTHS[leads[1]]}` : ""}` : club.scores[best]! > 60 ? `Strongest on ${POINTS[best]}` : "Below average in every part";
  return club.scores[worst]! < 55 && worst !== best ? `${good}. Weakest on ${POINTS[worst]}.` : `${good}.`;
}

/** Players who joined and left each club since the season began. A player who came back counts as neither. */
export function seasonMoves(slug: string, data: Pick<RankingData, "players" | "transfers">): { joined: RankedPlayer[]; left: RankedPlayer[] } {
  const start = squadsOn("", data.players, data.transfers);
  const now = squadsOn("9999", data.players, data.transfers);
  return {
    joined: data.players.filter((p) => now.get(p.id) === slug && start.get(p.id) !== slug),
    left: data.players.filter((p) => now.get(p.id) !== slug && start.get(p.id) === slug),
  };
}
