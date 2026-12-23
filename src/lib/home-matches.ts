import type { Match } from "./league";

type HomeMatch = Pick<Match, "status" | "date" | "matchday" | "round">;
export type HomeMatches<M> = { stage: "league" | "playoffs"; upcoming: M[]; results: M[] };

const oldest = (a: HomeMatch, b: HomeMatch) => Date.parse(a.date) - Date.parse(b.date);
const newest = (a: HomeMatch, b: HomeMatch) => oldest(b, a);
const done = (m: HomeMatch) => m.status === "completed";

/**
 * What the home page lists under the table. The coming two matchdays are the first two that still have a match to play:
 * their unplayed matches are upcoming and their played ones are results. If none has been played, results come from the
 * last two finished matchdays instead. Once every league match is over, only playoff matches are shown.
 */
export function homeMatches<M extends HomeMatch>(league: M[], playoffs: M[]): HomeMatches<M> {
  const days = [...new Set(league.map((m) => m.matchday))].sort((a, b) => a - b);
  const inDays = (chosen: number[]) => league.filter((m) => chosen.includes(m.matchday));
  const open = days.filter((day) => inDays([day]).some((m) => !done(m)));

  if (league.length > 0 && open.length === 0) {
    return { stage: "playoffs", upcoming: playoffs.filter((m) => !done(m)).sort(oldest), results: playoffs.filter(done).sort(newest) };
  }
  const coming = inDays(open.slice(0, 2));
  const played = coming.filter(done);
  const finished = days.filter((day) => !open.includes(day)).slice(-2);
  return { stage: "league", upcoming: coming.filter((m) => !done(m)).sort(oldest), results: (played.length > 0 ? played : inDays(finished)).sort(newest) };
}

/** The top three by a number, leaving out anyone on zero; players level on the number share a place. */
export function topThree<P extends { name: string }>(players: P[], value: (player: P) => number): { player: P; value: number; place: number }[] {
  const ranked = players.map((player) => ({ player, value: value(player) })).filter((e) => e.value > 0).sort((a, b) => b.value - a.value || a.player.name.localeCompare(b.player.name));
  return ranked.slice(0, 3).map((e) => ({ ...e, place: ranked.findIndex((x) => x.value === e.value) + 1 }));
}
