/** Lower case without accents, so "Vinicius" also finds "Vinícius". */
const plain = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim().replace(/\s+/g, " ");

function rank(name: string, query: string) {
  if (name === query) return 0;
  if (name.startsWith(query)) return 1;
  if (name.includes(` ${query}`)) return 2;
  return name.includes(query) ? 3 : null;
}

/** Items whose name matches what was typed, best match first. Nothing typed means no results. */
export function searchByName<T>(items: T[], typed: string, names: (item: T) => string[]): T[] {
  const query = plain(typed);
  if (!query) return [];
  return items
    .flatMap((item) => {
      const ranks = names(item).map((name) => rank(plain(name), query)).filter((r) => r !== null);
      return ranks.length > 0 ? [{ item, rank: Math.min(...ranks), name: plain(names(item)[0] ?? "") }] : [];
    })
    .sort((a, b) => a.rank - b.rank || a.name.localeCompare(b.name))
    .map((found) => found.item);
}

type SeasonPlayer = { id: string; introduced_season?: number | null };

/** The newest season that lists this player, following the same rule as the season's own player list. */
export function latestSeasonFor(player: SeasonPlayer, rosters: { season: number; player_id: string }[], seasons: number[]): number | null {
  const listed = seasons.filter((season) => {
    if ((player.introduced_season ?? 1) > season) return false;
    const rows = rosters.filter((r) => r.season === season);
    return rows.length === 0 || rows.some((r) => r.player_id === player.id);
  });
  return listed.length > 0 ? Math.max(...listed) : null;
}
