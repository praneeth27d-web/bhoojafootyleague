import realMadrid from "@/assets/real-madrid-crest.webp";
import acMilan from "@/assets/ac-milan-crest.webp";
import bayern from "@/assets/bayern-crest.webp";
import psg from "@/assets/psg-crest.webp";
import manUnited from "@/assets/manchester-united-crest.webp";
import manCity from "@/assets/manchester-city-crest.webp";
import { useBadgeTap, useProfileTap } from "@/components/profile-links";
import { useSeason } from "@/components/season-context";
import { useClubSeason } from "@/components/club-season";
import { season1Name } from "@/lib/season1";
import { useClubs } from "@/lib/club-data";
import { cn } from "@/lib/utils";

// Clubs keep the slug they started with when they are renamed, so old matches and links still work. Careful: "ac-milan" is
// Manchester City, and AC Milan is "juventus".
const crests: Record<string, string> = {
  "ac-milan": manCity,
  "real-madrid": realMadrid,
  juventus: acMilan,
  chelsea: bayern,
  arsenal: psg,
  barcelona: manUnited,
};

const season1Crests: Record<string, string> = {
  "ac-milan": manCity,
};

/** Team name for the currently selected season (Season 1 rebrands apply). */
export function useTeamName(slug: string, selectedSeason?: number) {
  const { season } = useSeason();
  const rowSeason = useClubSeason();
  const { teamName } = useClubs(selectedSeason);
  return ((selectedSeason ?? rowSeason ?? Number(season)) === 1 ? season1Name(slug) : undefined) ?? teamName(slug);
}

/** A club badge. Tapping it opens the club, even inside a match row; `link={false}` turns that off. */
export function TeamCrest({ slug, className, link = true, season: selectedSeason }: { slug: string; className?: string | undefined; link?: boolean; season?: number | undefined }) {
  const tappable = useBadgeTap() && link;
  const openClub = useProfileTap({ club: slug });
  const { season } = useSeason();
  const rowSeason = useClubSeason();
  const historicalSeason = selectedSeason ?? rowSeason ?? Number(season);
  const { allClubs } = useClubs(historicalSeason);
  const name = useTeamName(slug, historicalSeason);
  // A crest uploaded in League Admin wins over the one built into the website.
  const uploaded = historicalSeason === 1 ? undefined : allClubs.find((club) => club.slug === slug)?.crestUrl;
  const src = (historicalSeason === 1 ? season1Crests[slug] : undefined) ?? uploaded ?? crests[slug];
  if (!src) return <span onClick={tappable ? openClub : undefined} className={cn("font-semibold", tappable && "cursor-pointer")}>{name}</span>;
  return (
    <img
      src={src}
      alt={`${name} crest`}
      title={name}
      loading="lazy"
      onClick={tappable ? openClub : undefined}
      className={cn(
        "size-6 shrink-0 object-contain",
        // Invisible padding makes the badge easier to tap. None below it: that would make table rows taller.
        tappable && "-mx-1.5 -mt-1.5 box-content cursor-pointer px-1.5 pt-1.5 transition-opacity hover:opacity-75",
        className,
      )}
    />
  );
}

export function TeamBadge({
  slug,
  showName = true,
  nameOnPhones = true,
  nameFirst = false,
  className,
  crestClassName,
  season,
}: {
  slug: string;
  showName?: boolean;
  /** False leaves only the badge on phones, where a table has no room for the name. */
  nameOnPhones?: boolean;
  nameFirst?: boolean;
  className?: string | undefined;
  crestClassName?: string | undefined;
  season?: number | undefined;
}) {
  const label = useTeamName(slug, season);
  const name = <span className={cn("truncate font-semibold", !nameOnPhones && "sr-only sm:not-sr-only")}>{label}</span>;
  const crest = <TeamCrest slug={slug} className={crestClassName} season={season} />;
  const hiddenName = <span className="sr-only">{label}</span>;

  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      {showName ? (
        nameFirst ? (
          <>
            {name}
            {crest}
          </>
        ) : (
          <>
            {crest}
            {name}
          </>
        )
      ) : (
        <>
          {crest}
          {hiddenName}
        </>
      )}
    </span>
  );
}
