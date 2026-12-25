import { useEffect, useRef, useState } from "react";
import { PartyPopper, Trophy, Volume2, VolumeX } from "lucide-react";
import { TeamCrest } from "@/components/team-badge";
import { Button } from "@/components/ui/button";
import { useClubs } from "@/lib/club-data";
import { playResultSound, setSoundEnabled, soundEnabled, soundReady, unlockSound } from "@/lib/celebration-sound";
import type { Match } from "@/lib/league";
import { justFinished, matchResult, type MatchResult } from "@/lib/match-result";
import { cn } from "@/lib/utils";

const SHOW_MS = { win: 6000, draw: 4500, champions: 10000 } as const;
const COLOURS = {
  win: ["bg-[#11E376]", "bg-white", "bg-[#11E376]/60"],
  champions: ["bg-[#D4AF37]", "bg-white", "bg-[#F6E27A]", "bg-[#11E376]"],
};

/** Falling paper. Positions come from the index, so nothing jumps when the page redraws. */
function Confetti({ kind }: { kind: "win" | "champions" }) {
  const colours = COLOURS[kind];
  return (
    <div aria-hidden="true" className="absolute inset-0 overflow-hidden motion-reduce:hidden">
      {Array.from({ length: kind === "champions" ? 70 : 40 }, (_, i) => (
        <span
          key={i}
          className={cn("absolute -top-6 h-3.5 w-2 rounded-[1px]", colours[i % colours.length])}
          style={{ left: `${(i * 37) % 100}%`, animation: `confetti-fall ${2.6 + ((i * 7) % 16) / 10}s linear ${((i * 13) % 24) / 10}s ${kind === "champions" ? 3 : 1} both`, ["--drift" as string]: `${((i * 29) % 120) - 60}px` }}
        />
      ))}
    </div>
  );
}

/** The full-screen moment at full time. It closes by itself, on a tap or with Escape. */
function ResultScreen({ match, result, onClose }: { match: Match; result: MatchResult; onClose: () => void }) {
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const timer = setTimeout(() => close.current(), SHOW_MS[result.kind]);
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") close.current(); };
    window.addEventListener("keydown", onKey);
    return () => { clearTimeout(timer); window.removeEventListener("keydown", onKey); };
  }, [result.kind]);

  // Off when the visitor turned it off, or when the browser hasn't been tapped yet and so blocks sound.
  const [sound, setSound] = useState(() => soundEnabled() && soundReady());
  useEffect(() => (sound && result.kind !== "draw" ? playResultSound(result.kind) : undefined), [sound, result.kind]);
  async function toggleSound() {
    setSoundEnabled(!sound);
    if (!sound) await unlockSound();
    setSound(!sound && soundReady());
  }

  const champions = result.kind === "champions";
  return (
    <div role="status" aria-live="assertive" onClick={onClose} className="fixed inset-0 z-[60] flex cursor-pointer items-center justify-center overflow-hidden bg-background/90 px-6 backdrop-blur-sm animate-in fade-in duration-300">
      {result.kind !== "draw" && <Confetti kind={result.kind} />}
      {result.kind !== "draw" && <button type="button" aria-label={sound ? "Turn sound off" : "Turn sound on"} onClick={(event) => { event.stopPropagation(); void toggleSound(); }} className="absolute right-4 top-[max(1rem,env(safe-area-inset-top))] z-10 flex size-11 items-center justify-center rounded-full border border-border bg-surface-muted text-foreground">
        {sound ? <Volume2 aria-hidden="true" className="size-5" /> : <VolumeX aria-hidden="true" className="size-5" />}
      </button>}
      <div className="relative flex max-w-md flex-col items-center text-center">
        <p className="mb-5 text-sm font-semibold text-muted-foreground">{champions ? `Season ${match.season}` : "Full time"}</p>
        {result.winner ? (
          <div className="relative flex size-40 items-center justify-center">
            <span aria-hidden="true" className={cn("absolute inset-0 rounded-full border-4 motion-safe:animate-[result-ring_1.2s_ease-out_both]", champions ? "border-[#D4AF37]" : "border-primary")} />
            <span className="motion-safe:animate-[result-crest_0.7s_cubic-bezier(0.2,1.4,0.4,1)_both]"><TeamCrest link={false} slug={result.winner} className="size-24" /></span>
            {champions && <Trophy aria-hidden="true" className="absolute -bottom-3 size-12 rounded-full bg-background p-2 text-[#D4AF37] motion-safe:animate-[result-rise_0.5s_ease-out_0.6s_both]" />}
          </div>
        ) : (
          <div className="flex items-center gap-6 motion-safe:animate-[result-crest_0.7s_ease-out_both]">
            <TeamCrest link={false} slug={match.homeSlug} className="size-20" />
            <TeamCrest link={false} slug={match.awaySlug} className="size-20" />
          </div>
        )}
        <p className={cn("mt-7 text-balance text-4xl font-black leading-tight motion-safe:animate-[result-rise_0.5s_ease-out_0.3s_both] sm:text-5xl", champions ? "text-[#D4AF37]" : result.winner ? "text-primary" : "text-foreground")}>{result.title}</p>
        <p className="num mt-3 text-base font-semibold motion-safe:animate-[result-rise_0.5s_ease-out_0.5s_both]">{result.detail}</p>
        <button type="button" className="mt-8 text-xs font-semibold text-muted-foreground underline-offset-4 hover:underline">Tap to close</button>
      </div>
    </div>
  );
}

/** Plays the result the moment a match being watched ends. Several endings at once play one after the other. */
export function LiveResults({ matches, allMatches }: { matches: Match[]; allMatches: Match[] }) {
  const { teamName } = useClubs("all");
  const live = useRef<ReadonlySet<string>>(new Set());
  const [queue, setQueue] = useState<string[]>([]);

  useEffect(() => {
    const finished = justFinished(live.current, matches).map((m) => m.id);
    // A match stays watched until its final score has arrived too.
    live.current = new Set(matches.filter((m) => m.status === "live" || (live.current.has(m.id) && m.status === "completed" && !finished.includes(m.id))).map((m) => m.id));
    if (finished.length > 0) setQueue((waiting) => [...waiting, ...finished.filter((id) => !waiting.includes(id))]);
  }, [matches]);

  // Any tap while a match is on lets its full-time sound play later. Phones can block it again, so keep listening.
  const watching = matches.some((m) => m.status === "live");
  useEffect(() => {
    if (!watching) return;
    const onTap = () => { if (soundEnabled() && !soundReady()) void unlockSound(); };
    window.addEventListener("click", onTap);
    window.addEventListener("keydown", onTap);
    return () => { window.removeEventListener("click", onTap); window.removeEventListener("keydown", onTap); };
  }, [watching]);

  const match = allMatches.find((m) => m.id === queue[0]);
  const result = match && matchResult(match, allMatches, teamName);
  if (!match || !result) return null;
  return <ResultScreen key={match.id} match={match} result={result} onClose={() => setQueue((waiting) => waiting.slice(1))} />;
}

/** Lets anyone play a finished match's result again. */
export function ReplayResult({ match, allMatches, label = "Watch celebration" }: { match: Match; allMatches: Match[]; label?: string }) {
  const { teamName } = useClubs("all");
  const [playing, setPlaying] = useState(false);
  const result = matchResult(match, allMatches, teamName);
  if (!result) return null;
  return (
    <>
      <Button type="button" size="sm" variant="outline" onClick={async () => { if (soundEnabled()) await unlockSound(); setPlaying(true); }}><PartyPopper />{result.kind === "draw" ? "Watch result" : label}</Button>
      {playing && <ResultScreen match={match} result={result} onClose={() => setPlaying(false)} />}
    </>
  );
}
