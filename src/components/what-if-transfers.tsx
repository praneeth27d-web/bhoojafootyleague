import { useState, type FormEvent } from "react";
import { ArrowRight, Plus, X } from "lucide-react";
import { Card } from "@/components/app-shell";
import { ClubLink } from "@/components/profile-links";
import { TeamCrest } from "@/components/team-badge";
import { Button } from "@/components/ui/button";
import { useClubs } from "@/lib/club-data";
import { useLeague } from "@/lib/league-data";
import { formatCr } from "@/lib/market-value";
import { useRankingData } from "@/lib/use-power-rankings";
import { dealValues, playersInDeals, possibleDeal, type WhatIfDeal } from "@/lib/what-if";

const inputClass = "mt-1 w-full rounded-md border border-border bg-surface px-3 py-2 text-base text-foreground outline-none focus:border-primary disabled:opacity-60 sm:text-sm";
const labelClass = "block text-xs font-semibold text-muted-foreground";

function Change({ label, before, after }: { label: string; before: number; after: number }) {
  // Compare the values as shown, so an arrow never points at the same number.
  const [from, to] = [formatCr(before), formatCr(after)];
  return (
    <div className="flex items-center justify-between gap-3 text-xs">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="num font-bold">{from === to ? to : <><span className="font-semibold text-muted-foreground">{from}</span> <span aria-label="to">→</span> <span className={after > before ? "text-primary" : "text-destructive"}>{to}</span></>}</dd>
    </div>
  );
}

/** Pretend transfers for What If. They live in page state only and never touch real squads. */
export function WhatIfTransfers({ deals, onChange }: { deals: WhatIfDeal[]; onChange: (deals: WhatIfDeal[]) => void }) {
  const { players, getPlayerById } = useLeague();
  const data = useRankingData();
  const { teams, teamName } = useClubs();
  const [playerId, setPlayerId] = useState("");
  const [to, setTo] = useState("");
  const [swapId, setSwapId] = useState("");

  const used = playersInDeals(deals);
  const free = players.filter((p) => p.inSquad && !used.has(p.id));
  const player = free.find((p) => p.id === playerId);
  const swapOptions = free.filter((p) => p.teamSlug === to && p.id !== playerId);
  const next: WhatIfDeal = { playerId, toSlug: to, swapPlayerId: swapOptions.some((p) => p.id === swapId) ? swapId : null };
  const ready = !!player && possibleDeal(data.players, next);
  const option = (p: { id: string; name: string; marketValue: string | null }) => <option key={p.id} value={p.id}>{p.name}{p.marketValue ? ` · ${p.marketValue}` : ""}</option>;
  // A real transfer recorded while the page is open can make a pretend one impossible; it then stops counting and disappears.
  const shown = deals.filter((d) => possibleDeal(data.players, d));

  function add(e: FormEvent) {
    e.preventDefault();
    if (!ready) return;
    onChange([...shown, next]);
    setPlayerId(""); setTo(""); setSwapId("");
  }

  return (
    <Card title="Your transfers" action={shown.length > 0 ? <Button type="button" size="sm" variant="outline" onClick={() => onChange([])}>Clear transfers</Button> : undefined}>
      <form onSubmit={add} className="space-y-3 px-4 py-4">
        <label className={labelClass}>Player
          <select className={inputClass} value={player ? playerId : ""} onChange={(e) => {
            const chosen = getPlayerById(e.target.value);
            setPlayerId(e.target.value);
            if (chosen?.teamSlug === to) { setTo(""); setSwapId(""); }
          }}>
            <option value="">Choose player</option>
            {teams.map((t) => <optgroup key={t.slug} label={t.name}>{free.filter((p) => p.teamSlug === t.slug).map(option)}</optgroup>)}
          </select>
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className={labelClass}>Joining club
            <select className={inputClass} disabled={!player} value={to} onChange={(e) => { setTo(e.target.value); setSwapId(""); }}>
              <option value="">Choose club</option>
              {teams.filter((t) => t.slug !== player?.teamSlug).map((t) => <option key={t.slug} value={t.slug}>{t.name}</option>)}
            </select>
          </label>
          <label className={labelClass}>In exchange (optional)
            <select className={inputClass} disabled={!player || !to} value={next.swapPlayerId ?? ""} onChange={(e) => setSwapId(e.target.value)}>
              <option value="">Nobody</option>
              {swapOptions.map(option)}
            </select>
          </label>
        </div>
        <Button type="submit" disabled={!ready}><Plus />Add transfer</Button>
      </form>

      {shown.length > 0 && (
        <>
          <ul className="divide-y divide-border border-t border-border">
            {shown.map((d) => {
              const mover = getPlayerById(d.playerId);
              const swap = d.swapPlayerId ? getPlayerById(d.swapPlayerId) : undefined;
              if (!mover) return null;
              const move = (name: string, from: string, club: string) => (
                <div className="flex min-w-0 items-center gap-2">
                  <span className="min-w-0 flex-1 truncate text-sm font-semibold">{name}</span>
                  <TeamCrest slug={from} className="size-6" />
                  <ArrowRight className="size-3.5 shrink-0 text-muted-foreground" aria-label={`from ${teamName(from)} to ${teamName(club)}`} />
                  <TeamCrest slug={club} className="size-6" />
                </div>
              );
              return (
                <li key={d.playerId} className="flex items-center gap-2 py-2 pl-4 pr-2">
                  <div className="min-w-0 flex-1 space-y-2">
                    {move(mover.name, mover.teamSlug, d.toSlug)}
                    {swap && move(swap.name, d.toSlug, mover.teamSlug)}
                  </div>
                  <Button type="button" variant="ghost" size="icon" aria-label={`Remove ${mover.name}'s transfer`} onClick={() => onChange(shown.filter((x) => x.playerId !== d.playerId))}><X /></Button>
                </li>
              );
            })}
          </ul>
          <div className="border-t border-border px-4 py-4">
            <h3 className="mb-3 text-xs font-bold uppercase text-muted-foreground">Squad values</h3>
            <ul className="space-y-3">
              {dealValues(data.players, shown).map((club) => (
                <li key={club.slug} className="space-y-1">
                  <ClubLink slug={club.slug} className="text-sm font-semibold"><TeamCrest slug={club.slug} className="size-6" />{teamName(club.slug)}</ClubLink>
                  <dl className="space-y-1">
                    <Change label="Average value" {...club.average} />
                    <Change label="Super value" {...club.superAverage} />
                  </dl>
                </li>
              ))}
            </ul>
          </div>
        </>
      )}
      <p className="border-t border-border px-4 py-3 text-xs text-muted-foreground">These are only for trying ideas out: real squads never change, and they clear when you leave the page. They change the Power Rankings, not the league table.</p>
    </Card>
  );
}
