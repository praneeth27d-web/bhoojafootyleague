import { useQuery } from "@tanstack/react-query";
import { useSeason } from "@/components/season-context";
import { supabase } from "@/integrations/supabase/client";
import { setKnownClubs, teams as originalTeams } from "./league";
import { clubsForSeason, type Club } from "./clubs";

export const clubsQueryKey = ["clubs"] as const;
const fallback: Club[] = originalTeams.map((team) => ({ ...team, firstSeason: 1, crestPath: null }));

async function fetchClubs(): Promise<Club[]> {
  const { data, error } = await supabase.from("clubs").select("slug,name,short,first_season,crest_path").order("created_at").order("slug").limit(500);
  if (error) throw error;
  const paths = data.flatMap((club) => club.crest_path ? [club.crest_path] : []);
  const signed = paths.length ? await supabase.storage.from("club-crests").createSignedUrls(paths, 3600) : null;
  const urls = new Map((signed?.data ?? []).map((image) => [image.path, image.signedUrl]));
  setKnownClubs(data.map(({ slug, name, short }) => ({ slug, name, short })));
  return data.map((club) => ({ slug: club.slug, name: club.name, short: club.short, firstSeason: club.first_season, crestPath: club.crest_path, crestUrl: club.crest_path ? urls.get(club.crest_path) ?? undefined : undefined }));
}

export function useClubs(selectedSeason?: number | "all") {
  const { season } = useSeason();
  const query = useQuery({ queryKey: clubsQueryKey, queryFn: fetchClubs, staleTime: 30 * 60_000, refetchInterval: 30 * 60_000, refetchOnMount: "always" });
  const allClubs = query.data ?? fallback;
  const scope = selectedSeason ?? Number(season);
  const teams = scope === "all" ? allClubs : clubsForSeason(allClubs, scope);
  return { teams, allClubs, loading: query.isPending, error: query.error, teamName: (slug: string) => allClubs.find((team) => team.slug === slug)?.name ?? slug };
}