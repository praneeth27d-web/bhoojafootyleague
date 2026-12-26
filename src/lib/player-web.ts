import type { Match, Player } from "./league";
import { PENALTY_DETAILS_FROM_SEASON, penaltyRecord } from "./penalty-saves";

/** Games needed before a web means anything. More than 2 in goal also gives an outfield player a keeper web. */
export const WEB_GAMES = 3;

/** Warnings and bans are the season's own, as useLeague gives them. */
type WebPlayer = Pick<Player, "id" | "position" | "warnings" | "matchesBanned">;

export type CornerKey = "goals" | "ga" | "penalties" | "earned" | "conversion" | "potm" | "discipline" | "defence" | "assists" | "saves" | "penaltySaves" | "givenAway";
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
  average: number | null;
};

const LABELS: Record<CornerKey, string> = { goals: "Goals", penalties: "Penalties", ga: "G/A", earned: "Pens earned", conversion: "Pen conversion", potm: "POTM", discipline: "Discipline", defence: "Defence", assists: "Assists", saves: "Saves", penaltySaves: "Pen save %", givenAway: "Pens given away" };
/** Chosen by the league admin: every outfield position has the same corners, centre backs included. */
const OUTFIELD: CornerKey[] = ["goals", "assists", "ga", "discipline", "penalties", "potm"];
/** The Penalties corner is the average of these three. */
const PENALTY_PARTS: CornerKey[] = ["earned", "conversion", "givenAway"];
const KEEP: CornerKey[] = ["assists", "saves", "penaltySaves", "givenAway", "discipline", "defence"];
const isKeeper = (position: string | null) => /^GK$/i.test(position ?? "");

type Entry = Match["lineups"][number];
type Game = { match: Match; entry: Entry; inGoal: boolean };
const savesIn = (entry: Entry) => (entry as { saves?: number | null }).saves ?? null;

/** Finished games for the player's own club. Someone kept goal if they started there or have saves recorded. */
function gamesOf(playerId: string, matches: Match[]): Game[] {
  return matches.flatMap((match) => {
    if (match.status !== "completed") return [];
    const entry = match.lineups.find((l) => l.playerId === playerId && l.played && !l.isReplacement);
    return entry ? [{ match, entry, inGoal: (entry.role === "starter" && entry.positionIndex === 0) || (savesIn(entry) ?? 0) > 0 }] : [];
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

/** Who was in goal for each penalty of a match. */
const penaltyMatch = (match: Match) => {
  const keeper = (side: "home" | "away") => match.lineups.find((l) => l.side === side && l.role === "starter" && l.positionIndex === 0)?.playerId ?? null;
  return {
    keepers: { home: keeper("home"), away: keeper("away") },
    swaps: (match.substitutions ?? []).map((s) => ({ side: s.side, outId: s.playerOutId, inId: s.playerInId, at: s.recordedAt ?? null })),
    scored: match.goals.filter((g) => g.isPenalty && !g.isOwnGoal).flatMap((g) => { const side = match.lineups.find((l) => l.playerId === g.scorerId)?.side; return side ? [{ side, at: g.recordedAt ?? null }] : []; }),
    savedBy: match.penaltyEvents.filter((e) => e.eventType === "saved").map((e) => e.playerId),
  };
};

type Stats = Record<Exclude<CornerKey, "conversion" | "penaltySaves" | "penalties">, number | null> & { won: number; gaveAway: number; taken: number; scored: number; penaltiesSaved: number; penaltiesFaced: number; detailed: boolean };

function statsIn(player: WebPlayer, games: Game[], discipline: number): Stats {
  const sum = (count: (game: Game) => number) => games.reduce((total, game) => total + count(game), 0);
  const goals = sum(({ match }) => match.goals.filter((g) => g.scorerId === player.id && !g.isOwnGoal).length);
  const assists = sum(({ match }) => match.goals.filter((g) => g.assistId === player.id && !g.isOwnGoal).length);
  const scored = sum(({ match }) => match.goals.filter((g) => g.scorerId === player.id && !g.isOwnGoal && g.isPenalty).length);
  const events = (type: string) => sum(({ match }) => match.penaltyEvents.filter((e) => e.playerId === player.id && e.eventType === type).length);
  const recorded = games.filter(({ entry }) => savesIn(entry) !== null);
  const detailed = games.filter(({ match }) => match.season >= PENALTY_DETAILS_FROM_SEASON);
  const faced = detailed.map(({ match }) => penaltyRecord(player.id, penaltyMatch(match)));
  const penaltiesSaved = faced.reduce((total, f) => total + f.saved, 0);
  const each = (total: number) => total / Math.max(1, games.length);
  return {
    goals: each(goals),
    ga: each(goals + assists),
    won: events("earned"),
    gaveAway: events("conceded"),
    assists: each(assists),
    earned: each(events("earned")),
    potm: each(sum(({ match }) => (match.potmId === player.id ? 1 : 0))),
    defence: each(sum(({ match, entry }) => (entry.side === "home" ? match.awayGoals : match.homeGoals) ?? 0)),
    saves: recorded.length ? recorded.reduce((total, { entry }) => total + savesIn(entry)!, 0) / recorded.length : null,
    givenAway: detailed.length ? events("conceded") / detailed.length : null,
    penaltiesSaved,
    penaltiesFaced: penaltiesSaved + faced.reduce((total, f) => total + f.letIn, 0),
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

function cornerFor(key: CornerKey, own: Stats, others: Stats[]): Corner {
  const corner = { key, label: LABELS[key], missing: "" };
  if (key === "penalties") {
    // A part with nothing to judge, such as a player who has never taken one, is left out.
    const scores = PENALTY_PARTS.map((part) => cornerFor(part, own, others).score).filter((s): s is number => s !== null);
    const parts = [`Earned ${own.won}`, own.taken ? `scored ${own.scored} of ${own.taken}` : "none taken", ...(own.detailed ? [`gave away ${own.gaveAway}`] : [])];
    return { ...corner, score: Math.round(scores.reduce((a, b) => a + b, 0) / scores.length), detail: parts.join(", ") };
  }
  if (key === "conversion") {
    return own.taken
      ? { ...corner, score: Math.round((100 * own.scored) / own.taken), detail: `Scored ${own.scored} of ${own.taken} ${own.taken === 1 ? "penalty" : "penalties"}` }
      : { ...corner, score: null, missing: "None taken", detail: "No penalties taken" };
  }
  if (key === "penaltySaves") {
    return own.penaltiesFaced
      ? { ...corner, score: Math.round((100 * own.penaltiesSaved) / own.penaltiesFaced), detail: `Saved ${own.penaltiesSaved} of ${own.penaltiesFaced} ${own.penaltiesFaced === 1 ? "penalty" : "penalties"}` }
      : { ...corner, score: null, missing: own.detailed ? "None faced" : "Not recorded", detail: own.detailed ? "No penalties faced" : "Not recorded this season" };
  }
  const value = own[key];
  if (value === null) return { ...corner, score: null, missing: "Not recorded", detail: key === "saves" ? "No saves recorded yet" : "Not recorded this season" };
  const fewer = FEWER_IS_BETTER.includes(key);
  const rivals = others.map((o) => o[key]).filter((v): v is number => v !== null);
  const beaten = rivals.filter((v) => !same(v, value) && (fewer ? v > value : v < value)).length;
  const level = rivals.filter((v) => same(v, value)).length;
  // Never having done something is a 0, and a clean record is 100, however many others are level.
  const score = value === 0 && CLEAN[key] ? 100 : value === 0 && !fewer ? 0 : rivals.length ? Math.round((100 * (beaten + level / 2)) / rivals.length) : 50;
  const amount = value.toFixed(value !== 0 && value < 1 ? 2 : 1);
  const what = { goals: "goals", ga: "G/A", earned: "penalties earned", potm: "POTMs", assists: "assists", saves: "saves", defence: "goals conceded", discipline: "card points", givenAway: "penalties given away" }[key];
  const place = `${ordinal(rivals.length - beaten - level + 1)} of ${rivals.length + 1}`;
  return { ...corner, score, detail: (value === 0 && CLEAN[key]) || `${amount} ${what} per game, ${place}` };
}

/**
 * A player's web for the season: one for how they are listed, keeper or outfield, and a second when they have also played the
 * other side of the game, in goal or outfield, at least three times. Each web only counts games in that role.
 * Scores compare with every player on three games or more; saves compare with keepers only.
 */
export function playerWebs(playerId: string, players: WebPlayer[], matches: Match[]): PlayerWeb[] {
  const player = players.find((p) => p.id === playerId);
  if (!player) return [];
  const rivals = players.filter((p) => p.id !== playerId).flatMap((p) => {
    const games = gamesOf(p.id, matches);
    if (games.length < WEB_GAMES) return [];
    const discipline = cardPoints(p, matches);
    const inGoal = games.filter((g) => g.inGoal);
    return [{ ...statsIn(p, games, discipline), saves: inGoal.length >= WEB_GAMES ? statsIn(p, inGoal, discipline).saves : null }];
  });
  const all = gamesOf(playerId, matches);
  const discipline = cardPoints(player, matches);
  const web = (role: PlayerWeb["role"]): PlayerWeb => {
    const games = all.filter((g) => g.inGoal === (role === "keeper"));
    if (games.length < WEB_GAMES) return { role, games: games.length, corners: null, average: null };
    const own = statsIn(player, games, discipline);
    const corners = (role === "keeper" ? KEEP : OUTFIELD).map((key) => cornerFor(key, own, rivals));
    const scores = corners.flatMap((c) => (c.score === null ? [] : [c.score]));
    return { role, games: games.length, corners, average: scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : null };
  };
  const listed: PlayerWeb["role"] = isKeeper(player.position) ? "keeper" : "outfield";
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
