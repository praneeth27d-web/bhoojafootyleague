import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, ChevronDown } from "lucide-react";
import { AppShell, Card } from "@/components/app-shell";
import { TeamBadge, TeamCrest } from "@/components/team-badge";
import { Button } from "@/components/ui/button";
import { useLeague, useLeagueRaw } from "@/lib/league-data";
import { biggestTransfers, buildRecords, recordHolders, recordTop, type LeagueRecord, type RecordEntry, type RecordScope } from "@/lib/records";
import { transferDealLabel, transferFeeLabel } from "@/lib/transfer-deals";
import { useAwardHistory } from "@/lib/use-award-history";
import { useTeamOfWeek } from "@/lib/use-team-of-week";

export const Route = createFileRoute("/records")({
  head: () => ({
    meta: [
      { title: "Records — Bhooja Football League" },
      { name: "description", content: "Every BFL record: awards, goals, assists, cards, market values and the biggest transfers." },
      { property: "og:title", content: "BFL Records" },
      { property: "og:description", content: "Who holds every record in the Bhooja Football League." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Records,
});

type Holder = { name: string; slug: string };
type Lookup = { player: (id: string) => Holder | undefined; club: (id: string, season: number | null) => string | null };

const seasonNote = (entry: RecordEntry) => (entry.season === null ? "" : `Season ${entry.season}`);

function RecordRow({ record, lookup }: { record: LeagueRecord; lookup: Lookup }) {
  const holders = recordHolders(record);
  const first = holders[0];
  if (!first) {
    return (
      <li className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
        <span className="font-semibold">{record.title}</span>
        <span className="text-xs text-muted-foreground">Not set yet</span>
      </li>
    );
  }
  const club = lookup.club(first.playerId, first.season);
  const holderIds = [...new Set(holders.map((h) => h.playerId))];
  const names = holderIds.length > 2 ? `${holderIds.length} players` : holderIds.map((id) => lookup.player(id)?.name ?? "Unknown").join(" & ");
  const sameSeason = holders.every((h) => h.season === first.season);
  return (
    <li>
      <details className="group">
        <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3 transition-colors hover:bg-accent [&::-webkit-details-marker]:hidden">
          <span className="min-w-0 flex-1">
            <span className="block text-xs text-muted-foreground">{record.title}</span>
            <span className="mt-1 flex min-w-0 items-center gap-2">
              {holderIds.length === 1 && club && <TeamCrest slug={club} className="size-5" />}
              <span className="truncate text-sm font-bold">{names}</span>
              {first.season !== null && sameSeason && <span className="shrink-0 text-xs text-muted-foreground">{seasonNote(first)}</span>}
            </span>
          </span>
          <span className="num shrink-0 text-right text-sm font-bold text-primary">{first.label}</span>
          <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden="true" />
        </summary>
        <ol className="border-t border-border bg-surface-muted py-1">
          {recordTop(record).map((entry) => {
            const player = lookup.player(entry.playerId);
            const slug = lookup.club(entry.playerId, entry.season);
            if (!player) return null;
            return (
              <li key={`${entry.playerId}-${entry.season}`}>
                <Link to="/players/$playerSlug" params={{ playerSlug: player.slug }} className="flex items-center gap-3 px-4 py-2 text-sm transition-colors hover:bg-accent">
                  <span className="num w-4 text-muted-foreground">{record.entries.findIndex((e) => e.value === entry.value) + 1}</span>
                  {slug ? <TeamCrest slug={slug} className="size-5" /> : <span className="size-5" />}
                  <span className="min-w-0 flex-1 truncate font-medium">{player.name}{entry.season !== null && <span className="ml-2 text-xs font-normal text-muted-foreground">{seasonNote(entry)}</span>}</span>
                  <span className="num shrink-0 text-xs text-muted-foreground">{entry.label}</span>
                </Link>
              </li>
            );
          })}
        </ol>
      </details>
    </li>
  );
}

function Records() {
  const [scope, setScope] = useState<RecordScope>("season");
  const raw = useLeagueRaw();
  const { transfers } = useLeague("all");
  const { wins } = useAwardHistory();
  const { picks } = useTeamOfWeek();
  const groups = useMemo(() => buildRecords(raw, wins, picks, scope), [raw, wins, picks, scope]);
  const deals = useMemo(() => biggestTransfers(transfers), [transfers]);

  const lookup = useMemo<Lookup>(() => {
    const players = new Map(raw.players.map((p) => [p.id, { name: p.name, slug: p.slug }]));
    const rosters = raw.rosters ?? [];
    const latest = Math.max(0, ...rosters.map((r) => r.season));
    return {
      player: (id) => players.get(id),
      // A season's record shows the club from that season; an all-time record shows the player's club now.
      club: (id, season) => rosters.find((r) => r.player_id === id && r.season === (season ?? latest))?.team_slug ?? null,
    };
  }, [raw]);

  return (
    <AppShell title="Records">
      <div className="space-y-5">
        <div className="space-y-3">
          <div role="group" aria-label="Choose records" className="flex gap-2">
            <Button type="button" size="sm" variant={scope === "season" ? "default" : "outline"} aria-pressed={scope === "season"} onClick={() => setScope("season")}>In one season</Button>
            <Button type="button" size="sm" variant={scope === "all" ? "default" : "outline"} aria-pressed={scope === "all"} onClick={() => setScope("all")}>All time</Button>
          </div>
          <p className="text-xs text-muted-foreground">Tap a record to see the top five. Records start from Season 2, because Season 1's stats are incomplete.</p>
        </div>

        <div className="grid items-start gap-5 xl:grid-cols-2">
          {groups.map((group) => (
            <Card key={group.title} title={group.title}>
              <ul className="divide-y divide-border">
                {group.records.map((record) => <RecordRow key={`${scope}-${record.key}`} record={record} lookup={lookup} />)}
              </ul>
            </Card>
          ))}
        </div>

        <Card title="Biggest transfers">
          {deals.length === 0 ? (
            <p className="px-4 py-10 text-center text-sm text-muted-foreground">No transfer fees recorded yet.</p>
          ) : (
            <ol className="divide-y divide-border">
              {deals.map((deal, index) => (
                <li key={deal.id}>
                  <Link to="/players/$playerSlug" params={{ playerSlug: deal.playerSlug }} className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-accent">
                    <span className="num w-5 shrink-0 text-sm text-muted-foreground">{index + 1}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-bold">{deal.playerName}{deal.dealType === "swap" && deal.swapPlayerName && <span className="font-normal text-muted-foreground"> swapped with {deal.swapPlayerName}</span>}</span>
                      <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                        {deal.fromSlug && <><TeamBadge slug={deal.fromSlug} crestClassName="size-4" /><ArrowRight className="size-3.5 text-muted-foreground" aria-hidden="true" /></>}
                        <TeamBadge slug={deal.toSlug} crestClassName="size-4" />
                      </span>
                      <span className="mt-1 block text-xs text-muted-foreground">Season {deal.season}{(deal.dealType === "swap" || deal.dealType === "loan") && ` · ${transferDealLabel(deal.dealType)}`}</span>
                    </span>
                    <span className="num shrink-0 text-sm font-bold text-primary">{transferFeeLabel(deal.feeCr)}</span>
                  </Link>
                </li>
              ))}
            </ol>
          )}
        </Card>
      </div>
    </AppShell>
  );
}
