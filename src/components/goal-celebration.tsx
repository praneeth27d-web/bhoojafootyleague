import { useEffect, useRef, useState } from "react";
import { teamName } from "@/lib/league";

/** Shows a short celebration when a live score goes up while someone is watching. */
export function GoalCelebration({ live, home, away, homeSlug, awaySlug }: { live: boolean; home: number; away: number; homeSlug: string; awaySlug: string }) {
  const prev = useRef<{ home: number; away: number } | null>(null);
  const [scorer, setScorer] = useState<string | null>(null);

  useEffect(() => {
    const before = prev.current;
    prev.current = { home, away };
    if (!live || !before) return;
    const side = home > before.home ? homeSlug : away > before.away ? awaySlug : null;
    if (!side) return;
    setScorer(side);
    const t = setTimeout(() => setScorer(null), 3500);
    return () => clearTimeout(t);
  }, [live, home, away, homeSlug, awaySlug]);

  if (!scorer) return null;
  return (
    <div role="status" aria-live="assertive" className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 animate-[goal-flash_3.5s_ease-out_forwards] bg-[#11E376]/25" />
      <div className="relative animate-[goal-pop_3.5s_ease-out_forwards] rounded-2xl bg-[#11E376] px-10 py-6 text-center text-black shadow-2xl">
        <p className="text-5xl font-black tracking-widest">GOAL!</p>
        <p className="mt-1 text-lg font-semibold">{teamName(scorer)}</p>
      </div>
    </div>
  );
}
