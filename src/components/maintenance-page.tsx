import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import logoAsset from "@/assets/bfl-logo.png.asset.json";
import { REOPENS_AT, timeLeft } from "@/lib/maintenance";

const units = [["days", "Days"], ["hours", "Hours"], ["minutes", "Minutes"], ["seconds", "Seconds"]] as const;

/** Covers the website until it reopens, with a live countdown. */
export function MaintenancePage() {
  // The clock starts in the browser, so the server and the visitor never disagree about the time.
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, []);
  const left = now === null ? null : timeLeft(now);
  const finished = now !== null && now >= REOPENS_AT;

  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-background px-5 py-12 text-center text-foreground">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <div className="absolute inset-x-0 top-1/2 border-t-2 border-primary/15" />
        <div className="absolute left-1/2 top-1/2 size-[min(92vw,38rem)] -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-primary/15" />
        <div className="absolute left-1/2 top-0 h-24 w-64 -translate-x-1/2 border-x-2 border-b-2 border-primary/15 sm:h-32 sm:w-96" />
        <div className="absolute bottom-0 left-1/2 h-24 w-64 -translate-x-1/2 border-x-2 border-t-2 border-primary/15 sm:h-32 sm:w-96" />
      </div>
      <div className="relative w-full max-w-xl">
        <img src={logoAsset.url} alt="Bhooja Football League" className="mx-auto h-24 w-auto sm:h-28" />
        <h1 className="mt-8 text-3xl font-extrabold leading-tight sm:text-5xl">Website under maintenance</h1>
        <p className="mt-4 text-base font-semibold text-muted-foreground sm:text-lg">
          Reopens on <time dateTime="2027-01-01T12:00:00+05:30" className="text-foreground">1 January, 12:00 PM</time>
        </p>
        {finished ? (
          <p role="status" className="mt-8 rounded-lg border border-primary/40 bg-surface px-6 py-8 text-2xl font-extrabold text-primary">Opening any moment now</p>
        ) : (
          <div role="timer" aria-label="Time until the website reopens" className="mt-8 grid grid-cols-4 gap-2 sm:gap-3">
            {units.map(([key, label]) => (
              <div key={key} className="rounded-lg border border-border bg-surface px-1 py-4 sm:py-5">
                <span className="num block text-3xl font-bold tabular-nums text-primary sm:text-5xl">{left ? String(left[key]).padStart(2, "0") : "--"}</span>
                <span className="mt-1 block text-xs font-semibold text-muted-foreground">{label}</span>
              </div>
            ))}
          </div>
        )}
        <p className="mt-8 text-xl font-extrabold sm:text-2xl">Get ready for a big update</p>
        <Link to="/admin" className="mt-10 inline-block text-xs font-semibold text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">League admin</Link>
      </div>
    </main>
  );
}
