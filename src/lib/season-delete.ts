/** How much league data is saved under one season. */
export type SeasonContents = {
  matches: number;
  transfers: number;
  squadPlayers: number;
  fundGrants: number;
  awardPicks: number;
  newPlayers: number;
  newClubs: number;
};

const names: [keyof SeasonContents, string, string][] = [
  ["matches", "match", "matches"],
  ["transfers", "transfer", "transfers"],
  ["squadPlayers", "squad player", "squad players"],
  ["fundGrants", "club fund entry", "club fund entries"],
  ["awardPicks", "award pick", "award picks"],
  ["newPlayers", "player who joined that season", "players who joined that season"],
  ["newClubs", "club that joined that season", "clubs that joined that season"],
];

/** Readable list of what a season still holds, e.g. ["15 matches", "1 transfer"]. Empty means safe to delete. */
export function describeSeasonContents(contents: SeasonContents): string[] {
  return names
    .filter(([key]) => contents[key] > 0)
    .map(([key, one, many]) => `${contents[key]} ${contents[key] === 1 ? one : many}`);
}

/** The season to show once one is deleted: the newest that is left, or null when none would remain. */
export function seasonAfterDelete(numbers: number[], deleted: number): number | null {
  const left = numbers.filter((n) => n !== deleted);
  return left.length > 0 ? Math.max(...left) : null;
}
