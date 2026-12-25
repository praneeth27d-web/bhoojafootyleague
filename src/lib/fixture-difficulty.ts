export type Difficulty = "easy" | "medium" | "hard";
export type Outlook = "Manageable" | "Moderate" | "Brutal";

/** How hard a match is for a club, from its share of the wins against that opponent (0 to 1). */
export function fixtureDifficulty(share: number): Difficulty {
  return share >= 0.6 ? "easy" : share < 0.4 ? "hard" : "medium";
}

const POINTS: Record<Difficulty, number> = { easy: 1, medium: 2, hard: 3 };

/**
 * One word for a run of matches. Over three matches: two easy ones are manageable whatever the third is,
 * two hard ones are brutal unless the third is easy, and the rest is moderate.
 */
export function fixturesOutlook(difficulties: Difficulty[]): Outlook | null {
  if (difficulties.length === 0) return null;
  const average = difficulties.reduce((sum, d) => sum + POINTS[d], 0) / difficulties.length;
  return average <= 5 / 3 ? "Manageable" : average >= 2.5 ? "Brutal" : "Moderate";
}
