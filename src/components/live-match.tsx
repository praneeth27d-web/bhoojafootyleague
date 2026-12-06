import { useEffect, useState } from "react";
import type { Match } from "@/lib/league";
import { formatClock, liveScore, liveSeconds, periodCap, periodLabel, shootoutState } from "@/lib/live-match";
import { cn } from "@/lib/utils";

export function useNow(active: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [active]);
  return now;
}

export function LiveBadge() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-destructive px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-destructive-foreground">
      <span className="size-1.5 animate-pulse rounded-full bg-destructive-foreground" />
      Live
    </span>
  );
}

/** Clock text such as "07:32", "10:00 +2'", "Half time". */
export function LiveClock({ match }: { match: Match }) {
  const p = match.livePeriod;
  const running = match.status === "live" && (p === "first" || p === "second" || p === "et_first" || p === "et_second");
  const now = useNow(running);
  if (!running) return <span>{periodLabel(p)}</span>;
  const secs = liveSeconds(match.livePeriod, match.periodStartedAt, now);
  const extra = p === "second" || p === "et_second" ? match.extraTimeSecond : match.extraTimeFirst;
  const cap = periodCap(p);
  return (
    <span className="num">
      {formatClock(secs)}
      {extra > 0 && <span className="text-destructive"> +{extra}'</span>}
      {secs >= cap && <span className="text-muted-foreground"> · {periodLabel(match.livePeriod)} stoppage</span>}
    </span>
  );
}

export function liveScoreOf(match: Match) {
  return liveScore(match);
}

/** Penalty shootout: score plus a green (scored) or red (missed) circle per kick. */
export function ShootoutDots({ match, compact = false }: { match: Match; compact?: boolean }) {
  if (!match.shootout?.length && match.livePeriod !== "penalties") return null;
  const s = shootoutState(match.shootout);
  const row = (kicks: typeof s.homeKicks, label: string) => (
    <span className="flex items-center gap-1" aria-label={`${label}: ${kicks.filter((k) => k.scored).length} of ${kicks.length} scored`}>
      {kicks.map((k, i) => <span key={i} className={cn("block rounded-full", compact ? "size-2" : "size-3", k.scored ? "bg-[#11E376]" : "bg-red-500")} />)}
    </span>
  );
  if (compact) return <span className="num text-[11px] font-semibold text-muted-foreground">Pens {s.home}–{s.away}</span>;
  return (
    <div className="mt-2 flex flex-col items-center gap-1.5">
      <p className="num text-sm font-semibold text-muted-foreground">Penalties {s.home}–{s.away}{s.suddenDeath ? " · Sudden death" : ""}</p>
      <div className="flex items-center gap-4">
        {row(s.homeKicks, "Home penalties")}
        <span className="text-xs text-muted-foreground">·</span>
        {row(s.awayKicks, "Away penalties")}
      </div>
    </div>
  );
}
