import { createContext, useContext, type MouseEvent, type ReactNode } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { cn } from "@/lib/utils";

/** False inside a ClubLink, where the badge doesn't need its own tap. */
const BadgeTapContext = createContext(true);
export const useBadgeTap = () => useContext(BadgeTapContext);

/**
 * Tap handler for a badge or name sitting inside a bigger link, such as a match row: it opens the
 * profile while the rest of the row still opens the match. (A link can't be put inside a link.)
 */
export function useProfileTap(target: { club: string } | { player: string }) {
  const navigate = useNavigate();
  return (event: MouseEvent) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    event.stopPropagation();
    if ("club" in target) void navigate({ to: "/teams/$teamSlug/table", params: { teamSlug: target.club } });
    else void navigate({ to: "/players/$playerSlug", params: { playerSlug: target.player } });
  };
}

/** A club's badge and/or name as a normal link to its page. Don't use it inside another link. */
export function ClubLink({ slug, className, title, children }: { slug: string; className?: string; title?: string; children: ReactNode }) {
  return (
    <BadgeTapContext.Provider value={false}>
      <Link to="/teams/$teamSlug/table" params={{ teamSlug: slug }} title={title} aria-label={title} className={cn("inline-flex min-w-0 items-center gap-2 transition-colors hover:text-primary", className)}>{children}</Link>
    </BadgeTapContext.Provider>
  );
}

/** A name inside a bigger link or a button-like row that opens its own profile. */
export function NameTap({ target, children }: { target: { club: string } | { player: string }; children: ReactNode }) {
  return <span onClick={useProfileTap(target)} className="cursor-pointer hover:text-primary hover:underline">{children}</span>;
}
