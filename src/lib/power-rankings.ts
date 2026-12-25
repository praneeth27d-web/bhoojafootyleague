import type { Match } from "./league";
import { averageValue, marketValueAmount, superAverageValue } from "./market-value";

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
  /** Each club's average value last season, in rupees, to judge how hard last season's matches were. */
  lastSeasonValues: Map<string, number>;
};

export const FACTORS = ["value", "superValue", "form", "players"] as const;
export type Factor = (typeof FACTORS)[number];
export const FACTOR_LABELS: Record<Factor, string> = { value: "Average value", superValue: "Super value", form: "Form", players: "Player form" };
/** How much each part counts, out of 100. Chosen by the league admin. */
const WEIGHTS: Record<Factor, number> = { value: 50, superValue: 10, form: 20, players: 20 };
/** Smallest spread between clubs worth stretching, so tiny differences don't decide a part. */
const MIN_SPREAD: Record<Factor, number> = { value: 2, superValue: 2, form: 0.15, players: 0.25 };
/** Points lost on the 100 scale for each spread behind the best club. */
const POINTS_PER_SPREAD = 20;
const FORM_MATCHES = 5;

export type ClubRating = {
  slug: string;
  rank: number;
  /** The best club is 100, as in Opta's rankings, and the others trail by how far behind they are. */
  rating: number;
  /** Each part on the same scale. Null when there is nothing to judge yet. */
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

/** A player's contribution per match over their last five, from everything recorded. Replacement games don't count, as in Player Stats. */
function playerForm(playerId: string, position: string | null, newestFirst: Match[], usual: { conceded: number; points: number }) {
  let points = 0;
  let games = 0;
  for (const m of newestFirst) {
    if (games === FORM_MATCHES) break;
    const entry = m.lineups.find((l) => l.playerId === playerId);
    if (!entry || entry.isReplacement || !entry.played) continue;
    if (m.goals.length === 0 && m.homeGoals! + m.awayGoals! > 0) continue;
    const count = <T,>(list: T[], test: (item: T) => boolean) => list.filter(test).length;
    points += count(m.goals, (g) => g.scorerId === playerId && !g.isOwnGoal) + 0.8 * count(m.goals, (g) => g.assistId === playerId && !g.isOwnGoal);
    points -= 0.5 * count(m.goals, (g) => g.scorerId === playerId && g.isOwnGoal);
    points += m.potmId === playerId ? 2 : 0;
    points += 0.5 * count(m.penaltyEvents, (e) => e.playerId === playerId && e.eventType === "earned") - 0.5 * count(m.penaltyEvents, (e) => e.playerId === playerId && e.eventType === "missed");
    points -= 0.2 * count(m.cards, (c) => c.playerId === playerId && c.cardType === "yellow") + 0.8 * count(m.cards, (c) => c.playerId === playerId && c.cardType !== "yellow");
    points += 0.25 * ((entry as { saves?: number | null }).saves ?? 0);
    if (position && DEFENDERS.test(position)) {
      const conceded = entry.side === "home" ? m.awayGoals! : m.homeGoals!;
      points += Math.max(-1.5, Math.min(1.5, (usual.conceded - conceded) * 0.25));
    }
    games++;
  }
  // Two imaginary average games keep one great match from deciding everything, and place players without any.
  return (points + 2 * usual.points) / (games + 2);
}

/** Chance of winning from average values in crores: 10 rating points per crore on the usual Elo curve. */
export const winChance = (own: number, opponent: number) => 1 / (1 + 10 ** (((opponent - own) * 10) / 400));

/** Elo-style value of a result: how much better it was than expected, up to double for a big margin. */
export function resultValue(margin: number, chance: number, shootout = 0): number {
  const result = margin > 0 ? 1 : margin < 0 ? 0 : 0.5 + 0.25 * Math.sign(shootout);
  return (1 + Math.min(1, Math.max(0, Math.abs(margin) - 1) / 8)) * (result - chance);
}

const CRORE = 10_000_000;

/** Every club's rating at the end of a day. An empty day means before the season's first transfer or match. */
export function rateClubs(data: RankingData, day: string): ClubRating[] {
  const { season, clubs } = data;
  const averagesOn = (when: string) => {
    const at = squadsOn(when, data.players, data.transfers);
    return new Map(clubs.map((slug) => [slug, averageValue(data.players.filter((p) => at.get(p.id) === slug)) / CRORE]));
  };
  const clubOf = squadsOn(day, data.players, data.transfers);
  const played = data.matches
    .filter((m) => finished(m) && (m.season === season - 1 || (m.season === season && matchDay(m) <= day)))
    .sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
  const usual = { conceded: mean(played.flatMap((m) => [m.homeGoals!, m.awayGoals!])), points: 0.8 };

  const raw = clubs.map((slug) => {
    const squad = data.players.filter((p) => clubOf.get(p.id) === slug).sort((a, b) => crores(b) - crores(a) || a.name.localeCompare(b.name));
    const lastFive = played.filter((m) => m.homeSlug === slug || m.awaySlug === slug).slice(0, FORM_MATCHES);
    const form = lastFive.map((m) => {
      const home = m.homeSlug === slug;
      const values = m.season === season ? averagesOn(matchDay(m)) : data.lastSeasonValues;
      const value = (club: string) => (m.season === season ? values.get(club) ?? 0 : (values.get(club) ?? 0) / CRORE);
      const shootout = (m.shootout ?? []).reduce((sum, kick) => sum + (kick.scored ? ((kick.side === "home") === home ? 1 : -1) : 0), 0);
      return resultValue((m.homeGoals! - m.awayGoals!) * (home ? 1 : -1), winChance(value(slug), value(home ? m.awaySlug : m.homeSlug)), shootout);
    });
    const best = squad.map((p) => playerForm(p.id, p.position, played, usual)).sort((a, b) => b - a).slice(0, 5);
    return {
      slug, squad,
      factors: {
        value: averageValue(squad) / CRORE,
        superValue: superAverageValue(squad) / CRORE,
        form: form.length ? mean(form) : null,
        players: best.length ? mean(best) : null,
      } satisfies Record<Factor, number | null>,
    };
  });

  /** How many spreads each club is above or below the league average in a part. */
  const scaled = new Map<Factor, { of: (value: number) => number; best: number }>();
  for (const factor of FACTORS) {
    const values = raw.map((c) => c.factors[factor]).filter((v): v is number => v !== null);
    const middle = mean(values);
    const spread = Math.max(MIN_SPREAD[factor], Math.sqrt(mean(values.map((v) => (v - middle) ** 2))));
    const of = (value: number) => (value - middle) / spread;
    scaled.set(factor, { of, best: values.length ? Math.max(...values.map(of)) : 0 });
  }
  const show = (behind: number) => Math.max(1, 100 - POINTS_PER_SPREAD * behind);

  const rated = raw.map((club) => {
    let total = 0;
    let weight = 0;
    const scores = {} as Record<Factor, number | null>;
    for (const factor of FACTORS) {
      const value = club.factors[factor];
      const scale = scaled.get(factor)!;
      scores[factor] = value === null ? null : Math.round(show(scale.best - scale.of(value)));
      if (value === null) continue;
      total += WEIGHTS[factor] * scale.of(value);
      weight += WEIGHTS[factor];
    }
    return { slug: club.slug, strength: weight ? total / weight : 0, scores, squad: club.squad, canFieldTeam: club.squad.length >= 5 };
  });
  const top = Math.max(...rated.map((c) => c.strength));
  return rated
    .sort((a, b) => b.strength - a.strength || a.slug.localeCompare(b.slug))
    .map(({ strength, ...club }, index) => ({ ...club, rank: index + 1, rating: show(top - strength) }));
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

const STRENGTHS: Record<Factor, string> = { value: "the highest average value", superValue: "the highest super value", form: "the best form", players: "the players in the best form" };
const POINTS: Record<Factor, string> = { value: "average value", superValue: "super value", form: "form", players: "player form" };

/** One plain sentence on why a club is where it is. */
export function explainRating(club: ClubRating, all: ClubRating[]): string {
  if (!club.canFieldTeam) return `Only ${club.squad.length} ${club.squad.length === 1 ? "player" : "players"}, so they can't field five yet.`;
  const place = (f: Factor) => 1 + all.filter((other) => (other.scores[f] ?? 0) > club.scores[f]!).length;
  const parts = FACTORS.filter((f) => club.scores[f] !== null).map((factor) => ({ factor, place: place(factor) })).sort((a, b) => a.place - b.place);
  const best = parts[0];
  const worst = parts.at(-1);
  if (!best || !worst) return "Nothing to judge yet.";
  const leads = parts.filter((p) => p.place === 1).slice(0, 2);
  const lowerHalf = (p: { place: number }) => p.place > all.length / 2;
  const good = leads[0] ? `Has ${STRENGTHS[leads[0].factor]}${leads[1] ? ` and ${STRENGTHS[leads[1].factor]}` : ""}` : lowerHalf(best) ? "In the bottom half for every part" : `Strongest on ${POINTS[best.factor]}`;
  return lowerHalf(worst) && worst !== best ? `${good}. Weakest on ${POINTS[worst.factor]}.` : `${good}.`;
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
