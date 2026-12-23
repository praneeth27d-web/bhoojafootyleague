import type { Match } from "./league";

export type Meeting = Pick<Match, "id" | "season" | "date" | "homeSlug" | "awaySlug" | "status" | "homeGoals" | "awayGoals">;

const isPlayed = (m: Meeting) => m.status === "completed" && m.homeGoals != null && m.awayGoals != null;

/**
 * Meetings between the two clubs of `match`, newest first. From Season 3 this is every match they have played in
 * BFL history plus their other fixtures this season; earlier seasons keep showing that season only.
 */
export function clubMeetings<M extends Meeting>(match: Meeting, all: M[], allTime: boolean): M[] {
  return all
    .filter(
      (m) =>
        m.id !== match.id &&
        (m.season === match.season || (allTime && m.season < match.season && isPlayed(m))) &&
        ((m.homeSlug === match.homeSlug && m.awaySlug === match.awaySlug) ||
          (m.homeSlug === match.awaySlug && m.awaySlug === match.homeSlug)),
    )
    .sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
}

/** Win/draw/win record of the played meetings, from the point of view of `match`'s home and away clubs. */
export function meetingRecord(match: Meeting, meetings: Meeting[]) {
  const record = { homeWins: 0, draws: 0, awayWins: 0 };
  for (const m of meetings.filter(isPlayed)) {
    const sameSides = m.homeSlug === match.homeSlug;
    const home = (sameSides ? m.homeGoals : m.awayGoals) ?? 0;
    const away = (sameSides ? m.awayGoals : m.homeGoals) ?? 0;
    if (home > away) record.homeWins++;
    else if (home < away) record.awayWins++;
    else record.draws++;
  }
  return record;
}
