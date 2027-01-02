import type { Match, Player } from "./league";
import { PENALTY_DETAILS_FROM_SEASON } from "./penalty-saves";
import { concededEntered, concededInGoal, keeperGame, savePercentage } from "./save-rate";

/** Webs start here, chosen by the league admin so people can see how they work. Season 2 has no saves or penalties given away. */
export const WEBS_FROM_SEASON = 2;

/** Games needed before a web means anything. More than 2 in goal also gives an outfield player a keeper web. */
export const WEB_GAMES = 3;

/** Warnings and bans are the season's own, as useLeague gives them. */
type WebPlayer = Pick<Player, "id" | "position" | "warnings" | "matchesBanned">;

export type CornerKey = "goals" | "ga" | "penalties" | "earned" | "conversion" | "potm" | "discipline" | "defence" | "assists" | "saves" | "savePercentage" | "givenAway";
export type Corner = {
  key: CornerKey;
  label: string;
  /** 0 to 100, or null when there is nothing to judge. */
  score: number | null;
  /** Shown in place of a missing score. */
  missing: string;
  /** The real number behind the score. */
  detail: string;
};
export type PlayerWeb = {
  role: "keeper" | "outfield";
  games: number;
  /** Null until the player has enough games in this role. */
  corners: Corner[] | null;
  /** Out of 100. */
  rating: number | null;
};

const LABELS: Record<CornerKey, string> = { goals: "Goals", penalties: "Penalties", ga: "G/A", earned: "Pens earned", conversion: "Pen conversion", potm: "POTM", discipline: "Discipline", defence: "Defence", assists: "Assists", saves: "Total saves", savePercentage: "Save %", givenAway: "Pens given away" };
/** Chosen by the league admin: every outfield position has the same corners, centre backs included. */
const OUTFIELD: CornerKey[] = ["goals", "assists", "ga", "discipline", "penalties", "potm"];
/** What a player who has never taken a penalty gets for conversion: 21 points out of 33. */
const NEVER_TOOK_ONE = (100 * 21) / 33;
const KEEP: CornerKey[] = ["saves", "savePercentage", "discipline", "potm", "ga", "defence"];
const isKeeper = (position: string | null) => /^GK$/i.test(position ?? "");

type Entry = Match["lineups"][number];
type Game = { match: Match; entry: Entry; inGoal: boolean };
const savesIn = (entry: Entry) => (entry as { saves?: number | null }).saves ?? null;

/** Finished games for the player's own club. Someone kept goal if they started there or have saves recorded. */
function gamesOf(playerId: string, matches: Match[]): Game[] {
  return matches.flatMap((match) => {
    if (match.status !== "completed") return [];
    const entry = match.lineups.find((l) => l.playerId === playerId && l.played && !l.isReplacement);
    return entry ? [{ match, entry, inGoal: (entry.role === "starter" && entry.positionIndex === 0) || (savesIn(entry) ?? 0) > 0 || entry.goalsConceded != null }] : [];
  });
}

/** Card points per game, counting every game played, as a replacement too: 1 for a yellow or warning, 3 for a red or each match banned. */
function cardPoints(player: WebPlayer, matches: Match[]): number {
  const finished = matches.filter((m) => m.status === "completed");
  const played = finished.filter((m) => m.lineups.some((l) => l.playerId === player.id && l.played)).length;
  const own = finished.flatMap((m) => m.cards.filter((c) => c.playerId === player.id));
  const points = own.reduce((sum, c) => sum + (c.cardType === "yellow" ? 1 : 3), 0) + player.warnings + 3 * player.matchesBanned;
  return played ? points / played : points;
}

/** A match as the save percentage formula needs it. */
export const keeperMatch = (match: Match) => ({
  season: match.season,
  lineup: match.lineups.map((l) => ({ playerId: l.playerId, side: l.side, starter: l.role === "starter", place: l.positionIndex, saves: savesIn(l), conceded: l.goalsConceded ?? null })),
  swaps: (match.substitutions ?? []).map((s) => ({ side: s.side, outId: s.playerOutId, inId: s.playerInId, at: s.recordedAt ?? null })),
  score: { home: match.homeGoals ?? 0, away: match.awayGoals ?? 0 },
  goals: match.goals.flatMap((g) => {
    const side = match.lineups.find((l) => l.playerId === g.scorerId)?.side;
    return side ? [{ against: (side === "home") === Boolean(g.isOwnGoal) ? "home" as const : "away" as const, at: g.recordedAt ?? null }] : [];
  }),
});

/** Games in goal, goals let in during them, and matches in goal where the club conceded nothing. Shown on profiles only, never in a web. */
export function keeperRecord(playerId: string, matches: Match[]): { games: number; conceded: number; cleanSheets: number } {
  const record = { games: 0, conceded: 0, cleanSheets: 0 };
  for (const { match, entry } of gamesOf(playerId, matches)) {
    const conceded = concededInGoal(playerId, keeperMatch(match));
    if (conceded === null) continue;
    record.games += 1;
    record.conceded += conceded;
    if (((entry.side === "home" ? match.awayGoals : match.homeGoals) ?? 0) === 0) record.cleanSheets += 1;
  }
  return record;
}

type Stats = Record<Exclude<CornerKey, "conversion" | "penalties">, number | null> & { won: number; gaveAway: number; taken: number; scored: number; saved: number; conceded: number; detailed: boolean };

function statsIn(player: WebPlayer, games: Game[], discipline: number): Stats {
  const sum = (count: (game: Game) => number) => games.reduce((total, game) => total + count(game), 0);
  const goals = sum(({ match }) => match.goals.filter((g) => g.scorerId === player.id && !g.isOwnGoal).length);
  const assists = sum(({ match }) => match.goals.filter((g) => g.assistId === player.id && !g.isOwnGoal).length);
  const scored = sum(({ match }) => match.goals.filter((g) => g.scorerId === player.id && !g.isOwnGoal && g.isPenalty).length);
  const events = (type: string) => sum(({ match }) => match.penaltyEvents.filter((e) => e.playerId === player.id && e.eventType === type).length);
  const kept = games.flatMap(({ match }) => keeperGame(player.id, keeperMatch(match)) ?? []);
  const saves = kept.reduce((total, g) => total + g.saves, 0);
  const conceded = kept.reduce((total, g) => total + g.conceded, 0);
  const detailed = games.filter(({ match }) => match.season >= PENALTY_DETAILS_FROM_SEASON);
  const each = (total: number) => total / Math.max(1, games.length);
  return {
    goals: each(goals),
    ga: each(goals + assists),
    won: events("earned"),
    gaveAway: events("conceded"),
    assists: each(assists),
    earned: each(events("earned")),
    potm: each(sum(({ match }) => (match.potmId === player.id ? 1 : 0))),
    defence: each(sum(({ match, entry }) => {
      const kept = keeperMatch(match);
      const own = concededEntered(entry.side, kept) ? concededInGoal(player.id, kept) : null;
      return own ?? (entry.side === "home" ? match.awayGoals : match.homeGoals) ?? 0;
    })),
    saves: kept.length ? saves / kept.length : null,
    saved: saves,
    savePercentage: kept.length ? savePercentage(saves, conceded) : null,
    conceded,
    givenAway: detailed.length ? events("conceded") / detailed.length : null,
    detailed: detailed.length > 0,
    discipline,
    scored,
    taken: scored + events("missed"),
  };
}

const FEWER_IS_BETTER: CornerKey[] = ["discipline", "defence", "givenAway"];
/** Having none of these is a perfect score. */
const CLEAN: Partial<Record<CornerKey, string>> = { discipline: "No cards, warnings or bans", givenAway: "No penalties given away" };
const ordinal = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")}`;
const same = (a: number, b: number) => Math.abs(a - b) < 1e-9;

/** Scored by the number itself: the best per game is 100 and everyone else gets their share of it. */
const BY_SIZE: CornerKey[] = ["goals", "assists", "ga", "potm", "saves"];

function cornerFor(key: CornerKey, own: Stats, others: Stats[], keepers = false): Corner {
  const corner = { key, label: LABELS[key], missing: "" };
  if (key === "penalties") {
    // The league admin's rule: 33 points each. No penalties earned is 0, never having taken one is 21, and none given away is all 33.
    // Season 2 didn't record who gave them away, so everyone gets those 33 there.
    const earned = cornerFor("earned", own, others).score ?? 0;
    const conversion = own.taken ? (100 * own.scored) / own.taken : NEVER_TOOK_ONE;
    const givenAway = cornerFor("givenAway", own, others).score ?? 100;
    const parts = [`Earned ${own.won}`, own.taken ? `scored ${own.scored} of ${own.taken}` : "none taken", ...(own.detailed ? [`gave away ${own.gaveAway}`] : [])];
    return { ...corner, score: Math.round((earned + conversion + givenAway) / 3), detail: parts.join(", ") };
  }
  if (key === "givenAway" && own.givenAway !== null) {
    // By the real number, not by rank, so giving away 1 is nowhere near as bad as giving away 12. One a game or more is 0.
    return { ...corner, score: Math.round(100 * Math.max(0, 1 - own.givenAway)), detail: `Gave away ${own.gaveAway}` };
  }
  if (key === "conversion") {
    return own.taken
      ? { ...corner, score: Math.round((100 * own.scored) / own.taken), detail: `Scored ${own.scored} of ${own.taken} ${own.taken === 1 ? "penalty" : "penalties"}` }
      : { ...corner, score: null, missing: "None taken", detail: "No penalties taken" };
  }
  if (key === "savePercentage") {
    // The real percentage, like penalty conversion.
    return own.savePercentage === null
      ? { ...corner, score: null, missing: "Not recorded", detail: "Not recorded this season" }
      : { ...corner, score: Math.round(own.savePercentage), detail: `${own.saved} saved, ${own.conceded} conceded` };
  }
  const value = own[key];
  if (value === null) return { ...corner, score: null, missing: "Not recorded", detail: "Not recorded this season" };
  const fewer = FEWER_IS_BETTER.includes(key);
  const rivals = others.map((o) => o[key]).filter((v): v is number => v !== null);
  const beaten = rivals.filter((v) => !same(v, value) && (fewer ? v > value : v < value)).length;
  const level = rivals.filter((v) => same(v, value)).length;
  // Never having done something is a 0, and a clean record is 100, however many others are level.
  const score = value === 0 && CLEAN[key] ? 100 : value === 0 && !fewer ? 0
    : BY_SIZE.includes(key) ? Math.round((100 * value) / Math.max(value, ...rivals))
    // The fewest goals conceded per game is 100, and conceding twice as many is 50.
    : key === "defence" ? (value === 0 ? 100 : Math.round((100 * Math.min(value, ...rivals)) / value))
    : rivals.length ? Math.round((100 * (beaten + level / 2)) / rivals.length) : 50;
  const amount = value.toFixed(value !== 0 && value < 1 ? 2 : 1);
  const what = { goals: "goals", ga: "G/A", earned: "penalties earned", potm: "POTMs", assists: "assists", saves: "saves", savePercentage: "saved", defence: "goals conceded", discipline: "card points", givenAway: "penalties given away" }[key];
  const place = `${ordinal(rivals.length - beaten - level + 1)} of ${rivals.length + 1}`;
  return { ...corner, score, detail: (value === 0 && CLEAN[key]) || `${key === "saves" ? `${own.saved} in total, ` : ""}${amount} ${what} per game, ${place}${keepers ? " keepers" : ""}` };
}

/** How much each corner counts, set by the league admin. */
export const WEIGHTS: Record<PlayerWeb["role"], Partial<Record<CornerKey, number>>> = {
  outfield: { goals: 20, assists: 20, ga: 20, penalties: 15, potm: 15, discipline: 10 },
  keeper: { savePercentage: 35, saves: 20, defence: 15, potm: 15, discipline: 10, ga: 5 },
};

/** One number out of 100. A corner with nothing recorded is left out, and the others share its part. */
function ratingOf(corners: Corner[], role: PlayerWeb["role"]): number | null {
  let total = 0;
  let counted = 0;
  for (const { key, score } of corners) {
    if (score === null) continue;
    const weight = WEIGHTS[role][key] ?? 0;
    total += weight * score;
    counted += weight;
  }
  return counted ? Math.round(total / counted) : null;
}

/**
 * A player's web for the season: one for how they are listed, keeper or outfield, and a second when they have also played the
 * other side of the game, in goal or outfield, at least three times. Each web only counts games in that role.
 * Outfield webs and discipline compare with every player on three games or more; the rest of a keeper web compares
 * with players on three games or more in goal, counting only those games.
 */
export function playerWebs(playerId: string, players: WebPlayer[], matches: Match[]): PlayerWeb[] {
  return websOf(playerId, records(players, matches));
}

/** Everyone's rating by player id: the web for how they are listed, or their other one if only that has enough games. */
export function playerRatings(players: WebPlayer[], matches: Match[]): Map<string, number> {
  const all = records(players, matches);
  return new Map(players.flatMap((p) => {
    const rating = websOf(p.id, all).find((w) => w.rating !== null)?.rating;
    return rating == null ? [] : [[p.id, rating] as const];
  }));
}

type PlayerRecord = { player: WebPlayer; games: Game[]; discipline: number; all: Stats | null; inGoal: Stats | null };

/** Each player's games and what they add up to, null with too few games to be compared with. */
function records(players: WebPlayer[], matches: Match[]): PlayerRecord[] {
  return players.map((player) => {
    const games = gamesOf(player.id, matches);
    const kept = games.filter((g) => g.inGoal);
    const discipline = cardPoints(player, matches);
    const stats = (counted: Game[]) => (counted.length < WEB_GAMES ? null : statsIn(player, counted, discipline));
    return { player, games, discipline, all: stats(games), inGoal: stats(kept) };
  });
}

function websOf(playerId: string, everyone: PlayerRecord[]): PlayerWeb[] {
  const own = everyone.find((r) => r.player.id === playerId);
  if (!own) return [];
  const others = everyone.filter((r) => r !== own);
  const rivals = others.flatMap((r) => r.all ?? []);
  const keepers = others.flatMap((r) => r.inGoal ?? []);
  const web = (role: PlayerWeb["role"]): PlayerWeb => {
    const games = own.games.filter((g) => g.inGoal === (role === "keeper"));
    if (games.length < WEB_GAMES) return { role, games: games.length, corners: null, rating: null };
    const stats = statsIn(own.player, games, own.discipline);
    const corners = (role === "keeper" ? KEEP : OUTFIELD).map((key) => (role === "keeper" && key !== "discipline" ? cornerFor(key, stats, keepers, true) : cornerFor(key, stats, rivals)));
    return { role, games: games.length, corners, rating: ratingOf(corners, role) };
  };
  const listed: PlayerWeb["role"] = isKeeper(own.player.position) ? "keeper" : "outfield";
  const other = web(listed === "keeper" ? "outfield" : "keeper");
  return other.corners ? [web(listed), other] : [web(listed)];
}

/** Webs only fit on top of each other when their corners match. */
export const webShape = (web: PlayerWeb) => web.corners?.map((c) => c.key).join() ?? "";

/**
 * The web to show for each player being compared. Someone with two webs starts on the one that matches the most
 * others, so an outfield player who also keeps goal is compared in goal against a keeper. `chosen` overrides that.
 */
export function websToCompare(all: PlayerWeb[][], chosen: (PlayerWeb["role"] | undefined)[]): (PlayerWeb | null)[] {
  return all.map((webs, i) => {
    const own = webs.find((w) => w.role === chosen[i] && w.corners);
    if (own) return own;
    const matches = (web: PlayerWeb) => (web.corners ? all.filter((other, j) => j !== i && other.some((w) => webShape(w) === webShape(web))).length : -1);
    return [...webs].sort((a, b) => matches(b) - matches(a))[0] ?? null;
  });
}
