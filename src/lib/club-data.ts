import { useQuery } from "@tanstack/react-query";
import { useSeason } from "@/components/season-context";
import { useClubSeason } from "@/components/club-season";
import { supabase } from "@/integrations/supabase/client";
import { setKnownClubs, teams as originalTeams } from "./league";
import { clubInSeason, clubsForSeason, type Club, type ClubProfile } from "./clubs";

export const clubsQueryKey = ["clubs"] as const;
const fallback: Club[] = originalTeams.map((team) => ({ ...team, firstSeason: 1, crestPath: null }));

async function fetchClubs() {
  const { data, error } = await supabase.from("clubs").select("slug,name,short,first_season,crest_path").order("created_at").order("slug").limit(500);
  if (error) throw error;
  const profiles: ClubProfile[] = [];
  for (let offset = 0; ; ) {
    const page = await supabase.from("club_season_profiles").select("club_slug,season,name,short,crest_path").order("id").range(offset, offset + 499);
    if (page.error) throw page.error;
    if (!page.data.length) break;
    profiles.push(...page.data); offset += page.data.length;
  }
  const paths = [...new Set([...data, ...profiles].flatMap((club) => club.crest_path ? [club.crest_path] : []))];
  const signed = paths.length ? await supabase.storage.from("club-crests").createSignedUrls(paths, 3600) : null;
  const urls = new Map((signed?.data ?? []).map((image) => [image.path, image.signedUrl]));
  if (signed?.error) throw signed.error;
  const clubs: Club[] = data.map((club) => ({ slug: club.slug, name: club.name, short: club.short, firstSeason: club.first_season, crestPath: club.crest_path }));
  return { clubs, profiles, urls };
}

export function useClubs(selectedSeason?: number | "all") {
  const { season } = useSeason();
  const rowSeason = useClubSeason();
  const query = useQuery({ queryKey: clubsQueryKey, queryFn: fetchClubs, staleTime: 30 * 60_000, refetchInterval: 30 * 60_000, refetchOnMount: "always" });
  const baseClubs = query.data?.clubs ?? fallback;
  const profiles = query.data?.profiles ?? [];
  const at = (club: Club, number: number): Club => {
    const resolved = clubInSeason(club, profiles, number);
    return { ...resolved, crestUrl: resolved.crestPath ? query.data?.urls.get(resolved.crestPath) ?? undefined : undefined };
  };
  const displaySeason = typeof selectedSeason === "number" ? selectedSeason : rowSeason ?? Number(season);
  const allClubs = baseClubs.map((club) => at(club, displaySeason));
  // Legacy helpers always follow the menu, never whichever historical row rendered last.
  setKnownClubs(baseClubs.map((club) => at(club, Number(season))));
  const scope = selectedSeason ?? displaySeason;
  const teams = scope === "all" ? allClubs : clubsForSeason(allClubs, scope);
  return { teams, allClubs, profiles, loading: query.isPending, error: query.error,
    clubAt: (slug: string, number: number) => { const club = baseClubs.find((c) => c.slug === slug); return club ? at(club, number) : undefined; },
    nameAt: (slug: string, number: number) => { const club = baseClubs.find((c) => c.slug === slug); return club ? at(club, number).name : slug; },
    teamName: (slug: string) => allClubs.find((team) => team.slug === slug)?.name ?? slug };
}