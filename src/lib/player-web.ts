import type { Match, Player } from "./league";

/** Games needed before a web means anything. More than 2 in goal also gives an outfield player a keeper web. */
export const WEB_GAMES = 3;

/** Warnings and bans are the season's own, as useLeague gives them. */
type WebPlayer = Pick<Player, "id" | "position" | "warnings" | "matchesBanned">;

export type CornerKey = "ga" | "earned" | "conversion" | "potm" | "discipline" | "defence" | "assists" | "saves";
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

const LABELS: Record<CornerKey, string> = { ga: "G/A", earned: "Pens earned", conversion: "Pen conversion", potm: "POTM", discipline: "Discipline", defence: "Defence", assists: "Assists", saves: "Saves" };
const ATTACK: CornerKey[] = ["ga", "earned", "conversion", "potm", "discipline", "defence"];
const DEFEND: CornerKey[] = ["ga", "potm", "discipline", "defence"];
const KEEP: CornerKey[] = ["assists", "saves", "discipline", "defence"];
/** Full backs get the attacker and midfielder corners. Chosen by the league admin. */
const isDefender = (position: string | null) => /^CB$/i.test(position ?? "");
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

type Stats = Record<Exclude<CornerKey, "conversion">, number | null> & { taken: number; scored: number };

function statsIn(player: WebPlayer, games: Game[], discipline: number): Stats {
  const sum = (count: (game: Game) => number) => games.reduce((total, game) => total + count(game), 0);
  const goals = sum(({ match }) => match.goals.filter((g) => g.scorerId === player.id && !g.isOwnGoal).length);
  const assists = sum(({ match }) => match.goals.filter((g) => g.assistId === player.id && !g.isOwnGoal).length);
  const scored = sum(({ match }) => match.goals.filter((g) => g.scorerId === player.id && !g.isOwnGoal && g.isPenalty).length);
  const events = (type: string) => sum(({ match }) => match.penaltyEvents.filter((e) => e.playerId === player.id && e.eventType === type).length);
  const recorded = games.filter(({ entry }) => savesIn(entry) !== null);
  const each = (total: number) => total / Math.max(1, games.length);
  return {
    ga: each(goals + assists),
    assists: each(assists),
    earned: each(events("earned")),
    potm: each(sum(({ match }) => (match.potmId === player.id ? 1 : 0))),
    defence: each(sum(({ match, entry }) => (entry.side === "home" ? match.awayGoals : match.homeGoals) ?? 0)),
    saves: recorded.length ? recorded.reduce((total, { entry }) => total + savesIn(entry)!, 0) / recorded.length : null,
    discipline,
    scored,
    taken: scored + events("missed"),
  };
}

const FEWER_IS_BETTER: CornerKey[] = ["discipline", "defence"];
const ordinal = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")}`;
const same = (a: number, b: number) => Math.abs(a - b) < 1e-9;

function cornerFor(key: CornerKey, own: Stats, others: Stats[]): Corner {
  const corner = { key, label: LABELS[key], missing: "" };
  if (key === "conversion") {
    return own.taken
      ? { ...corner, score: Math.round((100 * own.scored) / own.taken), detail: `Scored ${own.scored} of ${own.taken} ${own.taken === 1 ? "penalty" : "penalties"}` }
      : { ...corner, score: null, missing: "None taken", detail: "No penalties taken" };
  }
  const value = own[key];
  if (value === null) return { ...corner, score: null, missing: "Not recorded", detail: "No saves recorded yet" };
  const fewer = FEWER_IS_BETTER.includes(key);
  const rivals = others.map((o) => o[key]).filter((v): v is number => v !== null);
  const beaten = rivals.filter((v) => !same(v, value) && (fewer ? v > value : v < value)).length;
  const level = rivals.filter((v) => same(v, value)).length;
  // Never having done something is a 0, and a clean record is 100, however many others are level.
  const score = value === 0 && key === "discipline" ? 100 : value === 0 && !fewer ? 0 : rivals.length ? Math.round((100 * (beaten + level / 2)) / rivals.length) : 50;
  const amount = value.toFixed(value !== 0 && value < 1 ? 2 : 1);
  const what = { ga: "G/A", earned: "penalties earned", potm: "POTMs", assists: "assists", saves: "saves", defence: "goals conceded", discipline: "card points" }[key];
  const place = `${ordinal(rivals.length - beaten - level + 1)} of ${rivals.length + 1}`;
  return { ...corner, score, detail: value === 0 && key === "discipline" ? "No cards, warnings or bans" : `${amount} ${what} per game, ${place}` };
}

/**
 * A player's web for the season: one for the position they are listed in, and a second when they have also played the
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
    const corners = (role === "keeper" ? KEEP : isDefender(player.position) ? DEFEND : ATTACK).map((key) => cornerFor(key, own, rivals));
    const scores = corners.flatMap((c) => (c.score === null ? [] : [c.score]));
    return { role, games: games.length, corners, average: scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : null };
  };
  const listed: PlayerWeb["role"] = isKeeper(player.position) ? "keeper" : "outfield";
  const other = web(listed === "keeper" ? "outfield" : "keeper");
  return other.corners ? [web(listed), other] : [web(listed)];
}
