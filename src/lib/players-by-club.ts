import type { Player, Team } from "./league";

export type PickablePlayer = Pick<Player, "id" | "name" | "teamSlug"> & { inSquad?: boolean | undefined };
export type ClubGroup<T> = { key: string; name: string; players: T[] };

/**
 * Players for a picker, grouped by the club they are at in the season being viewed. Clubs keep the order they are given in,
 * then any club that isn't in that season, then players without a club. Names run A to Z unless `keepOrder` is set.
 */
export function playersByClub<T extends PickablePlayer>(players: T[], clubs: Pick<Team, "slug" | "name">[], teamName: (slug: string) => string, keepOrder = false): ClubGroup<T>[] {
  const list = keepOrder ? players : [...players].sort((a, b) => a.name.localeCompare(b.name));
  const noClub = (p: T) => p.inSquad === false || !p.teamSlug;
  const withClub = list.filter((p) => !noClub(p));
  const listed = new Set(clubs.map((c) => c.slug));
  const others = [...new Set(withClub.map((p) => p.teamSlug))].filter((slug) => !listed.has(slug))
    .map((slug) => ({ slug, name: teamName(slug) })).sort((a, b) => a.name.localeCompare(b.name));
  return [
    ...[...clubs, ...others].map((c) => ({ key: c.slug, name: c.name, players: withClub.filter((p) => p.teamSlug === c.slug) })),
    { key: "no-club", name: "No club", players: list.filter(noClub) },
  ].filter((group) => group.players.length > 0);
}
