import realMadrid from "@/assets/real-madrid.png.asset.json";
import juventus from "@/assets/juventus.png.asset.json";
import chelsea from "@/assets/chelsea.png.asset.json";
import arsenal from "@/assets/arsenal.png.asset.json";
import manCity from "@/assets/man-city.png.asset.json";
import barcelona from "@/assets/barcelona.png.asset.json";
import { useBadgeTap, useProfileTap } from "@/components/profile-links";
import { useSeason } from "@/components/season-context";
import { season1Name } from "@/lib/season1";
import { useClubs } from "@/lib/club-data";
import { cn } from "@/lib/utils";

const crests: Record<string, string> = {
  "ac-milan": manCity.url,
  "real-madrid": realMadrid.url,
  juventus: juventus.url,
  chelsea: chelsea.url,
  arsenal: arsenal.url,
  barcelona: barcelona.url,
};

const season1Crests: Record<string, string> = {
  "ac-milan": manCity.url,
};

/** Team name for the currently selected season (Season 1 rebrands apply). */
export function useTeamName(slug: string) {
  const { season } = useSeason();
  const { teamName } = useClubs();
  return (season === "1" ? season1Name(slug) : undefined) ?? teamName(slug);
}

/** A club badge. Tapping it opens the club, even inside a match row; `link={false}` turns that off. */
export function TeamCrest({ slug, className, link = true }: { slug: string; className?: string | undefined; link?: boolean }) {
  const tappable = useBadgeTap() && link;
  const openClub = useProfileTap({ club: slug });
  const { season } = useSeason();
  const { allClubs } = useClubs();
  const name = useTeamName(slug);
  // A crest uploaded in League Admin wins over the one built into the website.
  const uploaded = season === "1" ? undefined : allClubs.find((club) => club.slug === slug)?.crestUrl;
  const src = (season === "1" ? season1Crests[slug] : undefined) ?? uploaded ?? crests[slug];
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
        slug === "juventus" && !uploaded && "dark:invert",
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
}: {
  slug: string;
  showName?: boolean;
  /** False leaves only the badge on phones, where a table has no room for the name. */
  nameOnPhones?: boolean;
  nameFirst?: boolean;
  className?: string | undefined;
  crestClassName?: string | undefined;
}) {
  const label = useTeamName(slug);
  const name = <span className={cn("truncate font-semibold", !nameOnPhones && "sr-only sm:not-sr-only")}>{label}</span>;
  const crest = <TeamCrest slug={slug} className={crestClassName} />;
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
