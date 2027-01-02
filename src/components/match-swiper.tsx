import { useRef, type ReactNode, type TouchEvent } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { type Match } from "@/lib/league";
import { useClubs } from "@/lib/club-data";
import { matchdayPlace, swipeDirection } from "@/lib/matchday-order";

/** True when the finger started on something that already moves sideways, such as a wide table. */
function movesSideways(target: EventTarget | null, stop: Element) {
  for (let el = target instanceof Element ? target : null; el && el !== stop; el = el.parentElement) {
    if (el instanceof HTMLInputElement || (el.scrollWidth > el.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(el).overflowX))) return true;
  }
  return false;
}

const arrowClass = "flex size-9 shrink-0 items-center justify-center rounded-md border border-border transition-colors";

function Arrow({ match, side }: { match: Match | null; side: "previous" | "next" }) {
  const { teamName } = useClubs(match?.season);
  const Icon = side === "previous" ? ChevronLeft : ChevronRight;
  if (!match) return <span aria-hidden="true" className={`${arrowClass} opacity-30`}><Icon className="size-4" /></span>;
  // Replacing keeps Back going to where the visitor came from, not through every match they swiped past.
  return <Link to="/matches/$matchId" params={{ matchId: match.id }} replace aria-label={`${side === "previous" ? "Previous" : "Next"} match: ${teamName(match.homeSlug)} v ${teamName(match.awaySlug)}`} className={`${arrowClass} hover:bg-accent`}><Icon className="size-4" aria-hidden="true" /></Link>;
}

/** Swipe left or right, or use the arrows, to move between the matches of a matchday or playoff round. */
export function MatchSwiper({ match, allMatches, children }: { match: Match; allMatches: Match[]; children: ReactNode }) {
  const navigate = useNavigate();
  const start = useRef<{ x: number; y: number; time: number } | null>(null);
  const { previous, next, place, total } = matchdayPlace(match, allMatches);
  if (total < 2) return <>{children}</>;

  const onTouchStart = (event: TouchEvent<HTMLDivElement>) => {
    const touch = event.touches[0];
    start.current = event.touches.length === 1 && touch && !movesSideways(event.target, event.currentTarget) ? { x: touch.clientX, y: touch.clientY, time: event.timeStamp } : null;
  };
  const onTouchEnd = (event: TouchEvent<HTMLDivElement>) => {
    const [from, touch] = [start.current, event.changedTouches[0]];
    start.current = null;
    if (!from || !touch) return;
    const direction = swipeDirection(from, { x: touch.clientX, y: touch.clientY, time: event.timeStamp }, window.innerWidth);
    const target = direction === "next" ? next : direction === "previous" ? previous : null;
    if (target) void navigate({ to: "/matches/$matchId", params: { matchId: target.id }, replace: true });
  };

  return (
    <div onTouchStart={onTouchStart} onTouchEnd={onTouchEnd} onTouchCancel={() => { start.current = null; }}>
      <nav aria-label="Matches on this matchday" className="mb-4 flex max-w-2xl items-center justify-between gap-3">
        <Arrow match={previous} side="previous" />
        <span className="text-xs font-semibold text-muted-foreground">{match.round ?? `Matchday ${match.matchday}`} · <span className="num">{place} of {total}</span></span>
        <Arrow match={next} side="next" />
      </nav>
      {children}
    </div>
  );
}
