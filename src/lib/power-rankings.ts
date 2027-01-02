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
  /** Matches from every season. This season's and last season's count. */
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
const MIN_SPREAD: Record<Exclude<Factor, "form">, number> = { value: 2, superValue: 2, players: 0.25 };
/** Form has its own fixed scale, so one club's result never moves the form of a club that didn't play. Close to the spread between clubs in Season 2. */
const FORM_SPREAD = 0.35;
/** An average club gets 60, and each spread above or below is worth 20 points. */
const AVERAGE_RATING = 60;
const POINTS_PER_SPREAD = 20;
const FORM_MATCHES = 5;

export type ClubRating = {
  slug: string;
  rank: number;
  /** From 1 to 99, where 60 is the league average. */
  rating: number;
  /** Each part on the same scale. Null when there is nothing to judge yet; the rating then counts that part as average. */
  scores: Record<Factor, number | null>;
  /** The club's place among all clubs in each part; clubs level on the figure share a place. Null like the score. */
  places: Record<Factor, number | null>;
  /** The real figures behind the two value parts, in crores. */
  crores: { value: number; superValue: number };
  squad: RankedPlayer[];
};
export type PowerRankings = { clubs: (ClubRating & { change: number })[]; latest: string | null };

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

/**
 * Average of a club's last five result values, given oldest first. Missing matches count as par.
 * A win never lowers it and a defeat never raises it, even when a bigger result drops out of the last five.
 */
export function teamForm(results: number[]): number {
  return results.reduce((form, value, i) => {
    const lastFive = results.slice(Math.max(0, i + 1 - FORM_MATCHES), i + 1).reduce((sum, v) => sum + v, 0) / FORM_MATCHES;
    return value > 0 ? Math.max(form, lastFive) : value < 0 ? Math.min(form, lastFive) : lastFive;
  }, 0);
}

/** The figures behind every club's rating at the end of a day, and how far each part is from the league average. */
function measureClubs(data: RankingData, day: string) {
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
    const results = played.filter((m) => m.homeSlug === slug || m.awaySlug === slug).reverse().map((m) => {
      const home = m.homeSlug === slug;
      const values = m.season === season ? averagesOn(matchDay(m)) : data.lastSeasonValues;
      const value = (club: string) => (m.season === season ? values.get(club) ?? 0 : (values.get(club) ?? 0) / CRORE);
      const shootout = (m.shootout ?? []).reduce((sum, kick) => sum + (kick.scored ? ((kick.side === "home") === home ? 1 : -1) : 0), 0);
      return resultValue((m.homeGoals! - m.awayGoals!) * (home ? 1 : -1), winChance(value(slug), value(home ? m.awaySlug : m.homeSlug)), shootout);
    });
    const squadHasPlayed = squad.some((p) => played.some((m) => m.lineups.some((l) => l.playerId === p.id && l.played && !l.isReplacement)));
    const best = squad.map((p) => playerForm(p.id, p.position, played, usual)).sort((a, b) => b - a).slice(0, 5);
    return {
      slug, squad,
      factors: {
        value: averageValue(squad) / CRORE,
        superValue: superAverageValue(squad) / CRORE,
        form: teamForm(results),
        players: best.length ? mean(best) : usual.points,
      } satisfies Record<Factor, number>,
      judged: { value: true, superValue: true, form: results.length > 0, players: squadHasPlayed } satisfies Record<Factor, boolean>,
    };
  });

  /** How many spreads each club is above or below the league average in a part. */
  const scaled = new Map<Factor, (value: number) => number>();
  for (const factor of FACTORS) {
    if (factor === "form") {
      scaled.set(factor, (value) => value / FORM_SPREAD);
      continue;
    }
    const values = raw.map((c) => c.factors[factor]);
    const middle = mean(values);
    const spread = Math.max(MIN_SPREAD[factor], Math.sqrt(mean(values.map((v) => (v - middle) ** 2))));
    scaled.set(factor, (value) => (value - middle) / spread);
  }
  const formOf = (player: Pick<RankedPlayer, "id" | "position">) => playerForm(player.id, player.position, played, usual);
  return { raw, scaled, formOf };
}

const show = (spreads: number) => Math.max(1, Math.min(99, AVERAGE_RATING + POINTS_PER_SPREAD * spreads));

/** Every club's rating at the end of a day. An empty day means before the season's first transfer or match. */
export function rateClubs(data: RankingData, day: string): ClubRating[] {
  const { raw, scaled } = measureClubs(data, day);
  const rated = raw.map((club) => {
    let total = 0;
    const scores = {} as Record<Factor, number | null>;
    const places = {} as Record<Factor, number | null>;
    for (const factor of FACTORS) {
      const spreads = scaled.get(factor)!(club.factors[factor]);
      scores[factor] = club.judged[factor] ? Math.round(show(spreads)) : null;
      places[factor] = club.judged[factor] ? 1 + raw.filter((c) => c.judged[factor] && c.factors[factor] - club.factors[factor] > 1e-9).length : null;
      total += (WEIGHTS[factor] / 100) * spreads;
    }
    return { slug: club.slug, strength: total, scores, places, crores: { value: club.factors.value, superValue: club.factors.superValue }, squad: club.squad };
  });
  return rated
    .sort((a, b) => b.strength - a.strength || a.slug.localeCompare(b.slug))
    .map(({ strength, ...club }, index) => ({ ...club, rank: index + 1, rating: show(strength) }));
}

/** Days of the season on which a match finished or a transfer happened, oldest first. */
function eventDays(data: RankingData): string[] {
  const games = data.matches.filter((m) => m.season === data.season && finished(m));
  return [...new Set([...data.transfers.map((t) => t.date), ...games.map(matchDay)])].sort();
}

/** Today's ranking, with the places each club gained or lost on the last day a match or transfer happened. */
export function powerRankings(data: RankingData): PowerRankings {
  const days = eventDays(data);
  const latest = days.at(-1) ?? null;
  const now = rateClubs(data, latest ?? "");
  const before = latest === null ? now : rateClubs(data, days.at(-2) ?? "");
  return { clubs: now.map((c) => ({ ...c, change: before.find((b) => b.slug === c.slug)!.rank - c.rank })), latest };
}

const TEAM_SIZE = 5;
const startersOf = (match: Pick<Match, "lineups">, side: "home" | "away") => match.lineups.filter((l) => l.side === side && l.role === "starter");

/** Both clubs have named all five starters. */
export const lineupsReady = (match: Pick<Match, "lineups">) => startersOf(match, "home").length >= TEAM_SIZE && startersOf(match, "away").length >= TEAM_SIZE;

/**
 * Both clubs' strength for one match from the players actually starting, replacements included, or null until both
 * lineups are in. The weights are the Power Rankings' own, but the value and player form parts judge these five
 * against the clubs' strongest fives, because whoever isn't playing can't help. Club form stays.
 */
export function lineupRatings(data: RankingData, match: Pick<Match, "homeSlug" | "awaySlug" | "lineups">): { home: number; away: number } | null {
  if (!lineupsReady(match)) return null;
  const { raw, scaled, formOf } = measureClubs(data, eventDays(data).at(-1) ?? "");
  const players = new Map(data.players.map((p) => [p.id, p]));
  const rate = (side: "home" | "away") => {
    const club = raw.find((c) => c.slug === (side === "home" ? match.homeSlug : match.awaySlug));
    if (!club) return null;
    const five = startersOf(match, side).map((l) => ({ id: l.playerId, position: players.get(l.playerId)?.position ?? null, marketValue: players.get(l.playerId)?.marketValue ?? l.marketValue ?? null }));
    const value = scaled.get("superValue")!(averageValue(five) / CRORE);
    const form = scaled.get("players")!(mean(five.map(formOf)));
    return show(((WEIGHTS.value + WEIGHTS.superValue) * value + WEIGHTS.form * scaled.get("form")!(club.factors.form) + WEIGHTS.players * form) / 100);
  };
  const [home, away] = [rate("home"), rate("away")];
  return home === null || away === null ? null : { home, away };
}

/** Every club's rating at the start of the season and after each day with a match or transfer, oldest first. */
export function ratingHistory(data: RankingData): { day: string; clubs: ClubRating[] }[] {
  return ["", ...eventDays(data)].map((day) => ({ day, clubs: rateClubs(data, day) }));
}

/** Rating gap that makes a club ten times as likely to win. Season 2 fits a smaller gap, but on too few matches to be that sure. */
const TEN_TIMES_GAP = 75;

/** A draw is likeliest between equal clubs, but BFL matches are high scoring, so it stays rare. */
const MOST_LIKELY_DRAW = 5;

/** The first club's share of the wins between two ratings, never below 5% or above 95%. */
export const winShare = (home: number, away: number) => Math.max(0.05, Math.min(0.95, 1 / (1 + 10 ** ((away - home) / TEN_TIMES_GAP))));

export type MatchChances = { home: number; draw: number; away: number };

/**
 * Whole percentages that always add up to 100. A league match keeps at least 1% for a draw; a playoff has none,
 * because extra time and penalties settle it. No club is ever certain to win or lose.
 */
export function matchChances(home: number, away: number, canDraw: boolean): MatchChances {
  const share = winShare(home, away);
  const draw = canDraw ? Math.max(1, Math.round(MOST_LIKELY_DRAW * 4 * share * (1 - share))) : 0;
  const homeWins = Math.round((100 - draw) * share);
  return { home: homeWins, draw, away: 100 - draw - homeWins };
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
