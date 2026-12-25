import { useMemo } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowRight, ChevronDown } from "lucide-react";
import { AppShell, Card } from "@/components/app-shell";
import { NameTap } from "@/components/profile-links";
import { TeamBadge, TeamCrest } from "@/components/team-badge";
import { useClubs } from "@/lib/club-data";
import { useLeague, useLeagueRaw } from "@/lib/league-data";
import { biggestTransfers, clubFinder, clubRecords, playerRecords, recordHolders, recordTop, type LeagueRecord } from "@/lib/records";
import { transferDealLabel, transferFeeLabel } from "@/lib/transfer-deals";

/** The chosen club is kept in the address, so a club can share its own records. */
type Search = { club?: string };

export const Route = createFileRoute("/records")({
  validateSearch: (search: Record<string, unknown>): Search => (typeof search["club"] === "string" && search["club"] ? { club: search["club"] } : {}),
  head: () => ({
    meta: [
      { title: "Records — Bhooja Football League" },
      { name: "description", content: "BFL records from every season: biggest wins, winning streaks, best single-match performances and biggest transfers." },
      { property: "og:title", content: "BFL Records" },
      { property: "og:description", content: "Who holds every record in the Bhooja Football League." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Records,
});

type FindName = (id: string) => string;
type FindSlug = (id: string) => string | undefined;

function RecordRow({ record, find, noun, playerSlug }: { record: LeagueRecord; find: FindName; noun: string; playerSlug?: FindSlug }) {
  const holders = recordHolders(record);
  const first = holders[0];
  if (!first) {
    return (
      <li className="flex items-center justify-between gap-3 px-4 py-4 text-sm">
        <span className="font-semibold">{record.title}</span>
        <span className="shrink-0 text-xs text-muted-foreground">Not set yet</span>
      </li>
    );
  }
  const ids = [...new Set(holders.map((h) => h.holder))];
  const holderName = (id: string) => {
    const player = playerSlug?.(id);
    if (playerSlug && !player) return <span key={id}>{find(id)}</span>;
    return <NameTap key={id} target={player ? { player } : { club: id }}>{find(id)}</NameTap>;
  };
  const names = ids.length > 2 ? `${ids.length} ${noun}` : ids.length === 2 ? <>{holderName(ids[0]!)} & {holderName(ids[1]!)}</> : holderName(ids[0]!);
  return (
    <li>
      <details className="group">
        <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-4 transition-colors hover:bg-accent [&::-webkit-details-marker]:hidden">
          <span className="min-w-0 flex-1">
            <span className="block text-xs text-muted-foreground">{record.title}</span>
            <span className="mt-1 flex min-w-0 items-center gap-2">
              {ids.length === 1 && first.clubSlug && <TeamCrest slug={first.clubSlug} className="size-5" />}
              <span className="truncate text-sm font-bold">{names}</span>
            </span>
            <span className="mt-1 block text-xs text-muted-foreground">{holders.length === 1 ? first.detail : ids.length === 1 ? `${holders.length} times` : "Shared record"}</span>
          </span>
          <span className="num shrink-0 text-right text-sm font-bold text-primary">{first.label}</span>
          <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden="true" />
        </summary>
        <ol className="border-t border-border bg-surface-muted py-1">
          {recordTop(record).map((entry) => {
            const row = (
              <>
                <span className="num w-4 shrink-0 text-muted-foreground">{record.entries.findIndex((e) => e.value === entry.value) + 1}</span>
                {entry.clubSlug ? <TeamCrest slug={entry.clubSlug} className="size-5" /> : <span className="size-5 shrink-0" />}
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{holderName(entry.holder)}</span>
                  <span className="block text-xs text-muted-foreground">{entry.detail}</span>
                </span>
                <span className="num shrink-0 text-xs font-semibold">{entry.label}</span>
              </>
            );
            const className = "flex items-center gap-3 px-4 py-2.5 text-sm transition-colors hover:bg-accent";
            const player = playerSlug?.(entry.holder);
            return (
              <li key={entry.key}>
                {entry.matchId
                  ? <Link to="/matches/$matchId" params={{ matchId: entry.matchId }} className={className}>{row}</Link>
                  : player
                  ? <Link to="/players/$playerSlug" params={{ playerSlug: player }} className={className}>{row}</Link>
                  : <Link to="/teams/$teamSlug/table" params={{ teamSlug: entry.holder }} className={className}>{row}</Link>}
              </li>
            );
          })}
        </ol>
      </details>
    </li>
  );
}

function Records() {
  const { transfers, allMatches, players } = useLeague("all");
  const { rosters } = useLeagueRaw();
  const search = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const { allClubs } = useClubs("all");
  const club = allClubs.find((c) => c.slug === search.club)?.slug ?? null;
  const { clubs, individuals, deals, findClub, findPlayer, playerSlug } = useMemo(() => {
    const names = new Map(allClubs.map((c) => [c.slug, c.name]));
    const teamName = (slug: string) => names.get(slug) ?? slug;
    const byId = new Map(players.map((p) => [p.id, p]));
    return {
      clubs: clubRecords(allMatches, teamName, club),
      individuals: playerRecords(allMatches, teamName, clubFinder(transfers, rosters ?? []), club),
      deals: biggestTransfers(transfers, club),
      findClub: teamName,
      findPlayer: (id: string) => byId.get(id)?.name ?? "Unknown",
      playerSlug: (id: string) => byId.get(id)?.slug,
    };
  }, [allMatches, players, transfers, rosters, allClubs, club]);

  return (
    <AppShell title="Records">
      <div className="space-y-5">
        <div className="space-y-3">
          <label className="flex max-w-xs items-center gap-3 text-xs font-semibold text-muted-foreground">
            Club
            <select
              className="w-full rounded-md border border-border bg-surface px-3 py-2 text-sm font-medium text-foreground outline-none focus:border-primary"
              value={club ?? ""}
              onChange={(e) => navigate({ to: ".", search: e.target.value ? { club: e.target.value } : {}, replace: true })}
            >
              <option value="">All clubs</option>
              {allClubs.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
            </select>
          </label>
          <p className="text-xs text-muted-foreground">
            {club ? `${findClub(club)}'s own records from every season. Only what players did for ${findClub(club)} counts.` : "The best from every season."} Tap a record to see the top five.
          </p>
        </div>
        <div className="grid items-start gap-5 xl:grid-cols-2">
          <Card title="Club Stats">
            <ul className="divide-y divide-border">{clubs.map((record) => <RecordRow key={`${club}-${record.key}`} record={record} find={findClub} noun="clubs" />)}</ul>
          </Card>
          <Card title="Player Stats">
            <ul className="divide-y divide-border">{individuals.map((record) => <RecordRow key={`${club}-${record.key}`} record={record} find={findPlayer} noun="players" playerSlug={playerSlug} />)}</ul>
          </Card>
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
                      <span className="block truncate text-sm font-bold">{deal.playerName}{deal.dealType === "swap" && deal.swapPlayerName && <span className="font-normal text-muted-foreground"> swapped with {deal.swapPlayerSlug ? <NameTap target={{ player: deal.swapPlayerSlug }}>{deal.swapPlayerName}</NameTap> : deal.swapPlayerName}</span>}</span>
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
