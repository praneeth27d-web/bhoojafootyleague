import type { Team } from "./league";

export type Club = Team & { firstSeason: number; crestPath: string | null; crestUrl?: string | undefined };

export type ClubProfile = { club_slug: string; season: number; name: string; short: string; crest_path: string | null };

/** A saved rebrand lasts until the next rebrand, never reaching into earlier seasons. */
export function clubInSeason(club: Club, profiles: ClubProfile[], season: number): Club {
  if (season < 3) return club;
  const profile = profiles.filter((p) => p.club_slug === club.slug && p.season <= season && p.season >= 3)
    .sort((a, b) => b.season - a.season)[0];
  return profile ? { ...club, name: profile.name, short: profile.short, crestPath: profile.crest_path ?? club.crestPath } : club;
}

export function clubsForSeason(clubs: Club[], season: number): Club[] {
  return clubs.filter((club) => club.firstSeason <= season);
}

export function validateNewClub(name: string, short: string, season: number): string | null {
  if (!Number.isInteger(season) || season < 3) return "New clubs may only join from Season 3 onwards.";
  if (name.trim().length < 2 || name.trim().length > 60) return "Enter a club name between 2 and 60 characters.";
  if (!/^[A-Z0-9]{2,5}$/.test(short.trim().toUpperCase())) return "Enter an abbreviation of 2–5 letters or numbers.";
  return null;
}

export function qualification(season: number, position: number, total: number): "qualified" | "playoffs" | "eliminated" | "none" {
  if (season >= 3) {
    if (position <= 4) return "playoffs";
    if (position > total - 2) return "eliminated";
    return "none";
  }
  return position === 1 ? "qualified" : position <= 3 ? "playoffs" : "eliminated";
}