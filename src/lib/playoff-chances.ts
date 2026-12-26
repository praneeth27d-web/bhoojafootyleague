import { tieWinner } from "./bracket";
import { computeStandings, type Match, type Team } from "./league";
import { liveScore } from "./live-match";
import { matchChances, winShare, type MatchChances } from "./power-rankings";

const PLACES = 4;
const RUNS = 10_000;
/** With this many matches left, every way they can end is checked to see what is already settled. */
const CHECK_EVERY_WAY = 8;
/** Used only until there are real results to copy. */
const USUAL_WINS: Score[] = [[7, 4], [6, 3], [9, 5], [5, 4]];
const USUAL_DRAWS: Score[] = [[4, 4]];

/** Winner's goals, then loser's. */
type Score = [number, number];
/** "yes" and "no" are certain. */
export type Settled = "yes" | "no" | "open";
export type Chance = { share: number; settled: Settled };
export type ClubChances = { slug: string; playoffs: Chance; first: Chance; champion: Chance };
export type SeasonState = {
  clubs: Team[];
  league: Match[];
  playoffs: Match[];
  /** Finished matches from any season, to copy scorelines from. */
  history: Match[];
  ratings: Map<string, number>;
  /** Chances right now for matches being played. */
  live?: Map<string, MatchChances>;
};

const done = (m: Match) => m.status === "completed" && m.homeGoals != null && m.awayGoals != null;
const has = (m: Match, slug: string) => m.homeSlug === slug || m.awaySlug === slug;

/** The same "random" numbers every time, so a refresh or another phone never shows a different answer. */
function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Which clubs are already certain of, or can no longer reach, a place in the top `places` of the league. */
export function settledPlaces(clubs: Team[], league: Match[], places: number): Map<string, Settled> {
  const table = computeStandings(league, clubs);
  const slugs = table.map((r) => r.team.slug);
  const points = table.map((r) => r.points);
  const left = league.filter((m) => !done(m)).map((m) => [slugs.indexOf(m.homeSlug), slugs.indexOf(m.awaySlug)] as const).filter(([h, a]) => h >= 0 && a >= 0);
  const games = slugs.map((_, i) => left.filter(([h, a]) => h === i || a === i).length);
  const canMiss = slugs.map(() => false);
  const canReach = slugs.map(() => false);

  // Level on points goes to goal difference, which can still change unless both clubs have finished.
  const check = (now: number[]) => slugs.forEach((_, i) => {
    let above = 0;
    let maybe = 0;
    now.forEach((other, j) => {
      if (j === i) return;
      if (other > now[i]!) above++;
      else if (other === now[i]!) { if (games[i] || games[j]) maybe++; else if (j < i) above++; }
    });
    if (above < places) canReach[i] = true;
    if (above + maybe >= places) canMiss[i] = true;
  });

  if (left.length <= CHECK_EVERY_WAY) {
    const play = (index: number, now: number[]) => {
      const game = left[index];
      if (!game) return check(now);
      for (const [h, a] of [[3, 0], [1, 1], [0, 3]] as const) {
        const next = [...now];
        next[game[0]]! += h;
        next[game[1]]! += a;
        play(index + 1, next);
      }
    };
    play(0, points);
  } else {
    // Too many ways to check, so only what each club's best and worst case already proves.
    slugs.forEach((_, i) => {
      const best = points[i]! + 3 * games[i]!;
      canReach[i] = points.filter((p, j) => j !== i && p > best).length < places;
      canMiss[i] = points.filter((p, j) => j !== i && p + 3 * games[j]! >= points[i]!).length >= places;
    });
  }
  return new Map(slugs.map((slug, i) => [slug, !canReach[i] ? "no" : !canMiss[i] ? "yes" : "open"]));
}

/** Plays out the rest of the season many times and counts how often each club gets there. */
export function playoffChances(state: SeasonState, runs = RUNS): ClubChances[] {
  const { clubs, league, playoffs, ratings, live } = state;
  const random = seeded(2027);
  const results = state.history.filter(done);
  const recorded = (draw: boolean): Score[] => results.filter((m) => (m.homeGoals === m.awayGoals) === draw).map((m) => [Math.max(m.homeGoals!, m.awayGoals!), Math.min(m.homeGoals!, m.awayGoals!)]);
  const wins = recorded(false).length ? recorded(false) : USUAL_WINS;
  const draws = recorded(true).length ? recorded(true) : USUAL_DRAWS;
  const pick = (list: Score[]) => list[Math.floor(random() * list.length)]!;
  const rating = (slug: string) => ratings.get(slug) ?? 60;

  /** Home and away goals for a match that isn't over. */
  const score = (chances: MatchChances, match?: Match): [number, number] => {
    const roll = random() * 100;
    const result = roll < chances.home ? 1 : roll < chances.home + chances.draw ? 0 : -1;
    if (match?.status === "live") {
      const now = liveScore(match);
      if (Math.sign(now.home - now.away) === result) return [now.home, now.away];
      const level = Math.max(now.home, now.away);
      return result > 0 ? [level + 1, now.away] : result < 0 ? [now.home, level + 1] : [level, level];
    }
    if (result === 0) return pick(draws);
    const [winner, loser] = pick(wins);
    return result > 0 ? [winner, loser] : [loser, winner];
  };

  const tieLegs = (legs: Match[], a: string, b: string, twoLegs: boolean): string => {
    const settled = tieWinner(legs);
    if (settled) return settled;
    const playing = legs.at(-1);
    const chances = playing && live?.get(playing.id);
    // The last leg being played already counts the first one, extra time and penalties.
    if (playing && chances && chances.draw === 0) return random() * 100 < chances.home ? playing.homeSlug : playing.awaySlug;
    const even = () => (random() < winShare(rating(a), rating(b)) ? a : b);
    const games = legs.length ? legs.length : twoLegs ? 2 : 1;
    if (games === 1) return even();
    let lead = 0;
    for (let i = 0; i < games; i++) {
      const leg = legs[i];
      const home = leg ? leg.homeSlug : a;
      const [h, w] = leg && done(leg) ? [leg.homeGoals!, leg.awayGoals!] : score((leg && live?.get(leg.id)) ?? matchChances(rating(home), rating(home === a ? b : a), true), leg);
      lead += home === a ? h - w : w - h;
    }
    return lead > 0 ? a : lead < 0 ? b : even();
  };

  const semis = playoffs.filter((m) => m.round === "Semi-Final").sort((x, y) => Date.parse(x.date) - Date.parse(y.date));
  const ties = [...new Set(semis.map((m) => [m.homeSlug, m.awaySlug].sort().join("|")))].slice(0, 2).map((key) => {
    const [a, b] = key.split("|") as [string, string];
    return { a, b, legs: semis.filter((m) => has(m, a) && has(m, b)) };
  });
  const final = playoffs.filter((m) => m.round === "Final");

  const base = computeStandings(league, clubs).map((r) => ({ slug: r.team.slug, name: r.team.name, points: r.points, gd: r.gd, gf: r.gf }));
  const index = new Map(base.map((r, i) => [r.slug, i]));
  const open = league.filter((m) => !done(m) && index.has(m.homeSlug) && index.has(m.awaySlug)).map((m) => ({ match: m, h: index.get(m.homeSlug)!, a: index.get(m.awaySlug)!, chances: live?.get(m.id) ?? matchChances(rating(m.homeSlug), rating(m.awaySlug), true) }));
  const count = new Map(base.map((r) => [r.slug, { playoffs: 0, first: 0, champion: 0 }]));

  for (let run = 0; run < runs; run++) {
    const rows = base.map((r) => ({ ...r }));
    for (const { match, h, a, chances } of open) {
      const [hg, ag] = score(chances, match);
      const [home, away] = [rows[h]!, rows[a]!];
      home.gf += hg; home.gd += hg - ag; away.gf += ag; away.gd += ag - hg;
      if (hg > ag) home.points += 3; else if (hg < ag) away.points += 3; else { home.points++; away.points++; }
    }
    rows.sort((x, y) => y.points - x.points || y.gd - x.gd || y.gf - x.gf || x.name.localeCompare(y.name));
    const top = rows.slice(0, PLACES).map((r) => r.slug);
    top.forEach((slug) => count.get(slug)!.playoffs++);
    if (top[0]) count.get(top[0])!.first++;

    let finalists: string[];
    if (final[0]) finalists = [final[0].homeSlug, final[0].awaySlug];
    else {
      const free = top.filter((slug) => !ties.some((t) => t.a === slug || t.b === slug));
      const pairs = [...ties];
      while (pairs.length < 2 && free.length >= 2) pairs.push({ a: free.shift()!, b: free.pop()!, legs: [] });
      finalists = pairs.map((t) => tieLegs(t.legs, t.a, t.b, true));
    }
    const [a, b] = finalists;
    const champion = a && b ? tieLegs(final, a, b, false) : a;
    const won = champion && count.get(champion);
    if (won) won.champion++;
  }

  const inTop = settledPlaces(clubs, league, PLACES);
  const onTop = settledPlaces(clubs, league, 1);
  const winner = tieWinner(final);
  const out = new Set(ties.flatMap((t) => { const through = tieWinner(t.legs); return through ? [through === t.a ? t.b : t.a] : []; }));
  const champion = (slug: string): Settled => {
    if (winner) return winner === slug ? "yes" : "no";
    if (final[0]) return has(final[0], slug) ? "open" : "no";
    return out.has(slug) || inTop.get(slug) === "no" ? "no" : "open";
  };
  const order = new Map(base.map((r, i) => [r.slug, i]));
  return base
    .map(({ slug }) => {
      const seen = count.get(slug)!;
      const chance = (n: number, settled: Settled): Chance => ({ share: settled === "yes" ? 1 : settled === "no" ? 0 : n / runs, settled });
      return { slug, playoffs: chance(seen.playoffs, inTop.get(slug)!), first: chance(seen.first, onTop.get(slug)!), champion: chance(seen.champion, champion(slug)) };
    })
    .sort((x, y) => y.playoffs.share - x.playoffs.share || y.champion.share - x.champion.share || order.get(x.slug)! - order.get(y.slug)!);
}

/** Whole percent. Only something certain shows 0 or 100. */
export const chancePercent = ({ share, settled }: Chance) => (settled === "yes" ? 100 : settled === "no" ? 0 : Math.max(1, Math.min(99, Math.round(share * 100))));
