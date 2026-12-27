import { useMemo } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { AppShell, Card } from "@/components/app-shell";
import { betterSide, CompareRow } from "@/components/compare-row";
import { ordinal, RatingChange } from "@/components/club-rating";
import { HeadToHead } from "@/components/head-to-head";
import { TableForm } from "@/components/table-form";
import { ClubLink } from "@/components/profile-links";
import { TeamCrest } from "@/components/team-badge";
import { AWARD_TITLES } from "@/lib/award-history";
import { clubAwards, clubTrophies } from "@/lib/club-compare";
import { useClubs } from "@/lib/club-data";
import type { Player } from "@/lib/league";
import { useLeague, useLeagueRaw } from "@/lib/league-data";
import { formatCr, marketValueAmount, squadValueStats } from "@/lib/market-value";
import { clubPreview, playersToWatch, previewMatches, recentStats } from "@/lib/match-preview";
import { calculatePlayerStatistics } from "@/lib/player-statistics";
import { FACTOR_LABELS, FACTORS, powerRankings, type Factor } from "@/lib/power-rankings";
import { useAwardHistory } from "@/lib/use-award-history";
import { usePlayerRatings } from "@/lib/use-player-ratings";
import { useRankingData } from "@/lib/use-power-rankings";
import { cn } from "@/lib/utils";

/** Clubs and players stay in the address, so a comparison can be shared. */
type Search = { a?: string; b?: string; pa?: string; pb?: string };
const keys = ["a", "b", "pa", "pb"] as const;

export const Route = createFileRoute("/compare-clubs")({
  validateSearch: (search: Record<string, unknown>): Search => {
    const kept: Search = {};
    for (const key of keys) { const value = search[key]; if (typeof value === "string" && value) kept[key] = value; }
    return kept;
  },
  head: () => ({
    meta: [
      { title: "Compare Clubs — Bhooja Football League" },
      { name: "description", content: "Compare two BFL clubs: power rankings, market values, form, trophies, key players and past meetings." },
      { property: "og:title", content: "BFL Club Comparison" },
      { property: "og:description", content: "Power rankings, market values, form, trophies and key players, side by side." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: CompareClubs,
});

const selectClass = "w-full min-w-0 rounded-md border border-border bg-surface px-2 py-2 text-sm font-semibold text-foreground outline-none focus:border-primary";
const byValue = (a: Player, b: Player) => marketValueAmount(b.marketValue) - marketValueAmount(a.marketValue) || a.name.localeCompare(b.name);
const seasonsText = (seasons: number[]) => (seasons.length === 0 ? "" : seasons.map((s) => `S${s}`).join(", "));

function CompareClubs() {
  const search = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const { allMatches, squad, season } = useLeague();
  const raw = useLeagueRaw();
  const { teams, allClubs, teamName } = useClubs();
  const { wins } = useAwardHistory();
  const ratingOf = usePlayerRatings();
  const rankingData = useRankingData();
  const rankings = useMemo(() => (season < 2 ? [] : powerRankings(rankingData).clubs), [rankingData, season]);

  const a = teams.find((t) => t.slug === search.a)?.slug ?? teams.find((t) => t.slug !== search.b)?.slug ?? "";
  const b = teams.find((t) => t.slug === search.b && t.slug !== a)?.slug ?? teams.find((t) => t.slug !== a)?.slug ?? "";

  const data = useMemo(() => {
    const recent = previewMatches(allMatches, season);
    const statData = { ...raw, matches: raw.matches.filter((m) => m.season >= 2) };
    const build = (slug: string, chosen: string | undefined) => {
      const players = squad(slug).sort(byValue);
      const key = players.find((p) => p.slug === chosen) ?? playersToWatch(players, recent, 1)[0]?.player;
      const awards = clubAwards(slug, wins, raw.rosters ?? []);
      return {
        players,
        ...clubPreview(slug, players, recent),
        average: squadValueStats(players).average,
        trophies: clubTrophies(slug, allMatches, allClubs),
        awards,
        key: key ? { player: key, stats: calculatePlayerStatistics(key.id, statData), recent: recentStats(key.id, recent), awards: wins.filter((w) => w.playerId === key.id).length } : null,
      };
    };
    return { recent, home: build(a, search.pa), away: build(b, search.pb) };
  }, [allMatches, squad, season, raw, wins, allClubs, a, b, search.pa, search.pb]);

  if (season < 2) {
    return (
      <AppShell title="Compare Clubs">
        <Card><p className="px-4 py-10 text-center text-sm text-muted-foreground">Club comparison starts from Season 2. Choose another season in the menu.</p></Card>
      </AppShell>
    );
  }

  const { home, away, recent } = data;
  const sides = [home, away] as const;
  const set = (next: Search) => navigate({ to: ".", search: next, replace: true });
  // Changing a club clears its chosen player, who may not be at the new club.
  const pickClub = (side: 0 | 1, slug: string) => set(side === 0
    ? { a: slug, b: slug === b ? a : b, ...(slug !== b && search.pb ? { pb: search.pb } : {}) }
    : { a: slug === a ? b : a, b: slug, ...(slug !== a && search.pa ? { pa: search.pa } : {}) });
  const pickPlayer = (side: 0 | 1, slug: string) => set({ ...search, a, b, ...(side === 0 ? { pa: slug } : { pb: slug }) });

  const row = (label: string, x: number | null, y: number | null, show: (n: number) => string = String, lowerWins = false) => (
    <CompareRow label={label} home={x === null ? "–" : show(x)} away={y === null ? "–" : show(y)} better={betterSide(x, y, lowerWins)} values={[x, y]} />
  );
  const medalRow = (label: string, x: number[], y: number[]) => (
    <CompareRow label={label} better={betterSide(x.length, y.length)}
      home={<>{x.length}{x.length > 0 && <span className="ml-1.5 text-xs font-semibold text-muted-foreground">{seasonsText(x)}</span>}</>}
      away={<>{y.length > 0 && <span className="mr-1.5 text-xs font-semibold text-muted-foreground">{seasonsText(y)}</span>}{y.length}</>} />
  );
  const [homeRank, awayRank] = [rankings.find((c) => c.slug === a), rankings.find((c) => c.slug === b)];
  /** A part's score with the club's league place beside it, so a score is never mistaken for the real value. */
  const partCell = (club: typeof homeRank, factor: Factor, side: "home" | "away") => {
    const [score, place] = [club?.scores[factor] ?? null, club?.places[factor] ?? null];
    if (score === null || place === null) return "–";
    const small = <span className={cn("text-xs font-semibold text-muted-foreground", side === "home" ? "ml-1.5" : "mr-1.5")}>{ordinal(place)}</span>;
    return side === "home" ? <>{score}{small}</> : <>{small}{score}</>;
  };
  const longest = Math.max(home.players.length, away.players.length);
  const oneDecimal = (n: number) => n.toFixed(1);

  return (
    <AppShell title="Compare Clubs" subtitle={`Season ${season}`}>
      <div className="max-w-2xl space-y-5">
        <Card>
          <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3 px-4 py-5">
            {([0, 1] as const).map((side) => {
              const club = sides[side]!;
              return (
                <label key={side} className={cn("flex min-w-0 flex-col items-center gap-3", side === 1 && "col-start-3")}>
                  <TeamCrest slug={club.slug} className="size-14" />
                  <select aria-label={`Club ${side + 1}`} className={selectClass} value={club.slug} onChange={(e) => pickClub(side, e.target.value)}>
                    {teams.map((t) => <option key={t.slug} value={t.slug}>{t.name}</option>)}
                  </select>
                </label>
              );
            })}
            <span aria-hidden="true" className="col-start-2 row-start-1 text-sm font-bold text-muted-foreground">vs</span>
          </div>
        </Card>

        {homeRank && awayRank && (
          <Card title="Power rankings" action={<Link to="/power-rankings" className="text-xs font-semibold text-primary hover:underline">View all</Link>}>
            <div role="table" aria-label="Power rankings" className="divide-y divide-border">
              <CompareRow label="Rank" better={betterSide(homeRank.rank, awayRank.rank, true)}
                home={<span className="inline-flex items-center">#{homeRank.rank}<RatingChange places={homeRank.change} /></span>}
                away={<span className="inline-flex items-center"><RatingChange places={awayRank.change} />#{awayRank.rank}</span>} />
              {row("Rating", homeRank.rating, awayRank.rating, oneDecimal)}
              {FACTORS.map((factor) => (
                <CompareRow key={factor} label={FACTOR_LABELS[factor]} better={betterSide(homeRank.scores[factor], awayRank.scores[factor])}
                  home={partCell(homeRank, factor, "home")} away={partCell(awayRank, factor, "away")} />
              ))}
            </div>
            <p className="border-t border-border px-4 py-3 text-xs text-muted-foreground">Scores are out of 99, where 60 is the league average, with each club's league place beside them. Arrows show places gained or lost in the latest update.</p>
          </Card>
        )}

        <Card title="Market values">
          <div role="table" aria-label="Market values" className="divide-y divide-border">
            {row("Total value", home.squadValue, away.squadValue, formatCr)}
            {row("Average value", home.average, away.average, formatCr)}
            {row("Super value", home.topFiveValue, away.topFiveValue, formatCr)}
            {row("Players", home.players.length, away.players.length)}
          </div>
          <div className="border-t border-border px-4 py-4">
            <h3 className="mb-2 text-xs font-bold uppercase text-muted-foreground">Every player by value</h3>
            {longest === 0 ? <p className="py-2 text-sm text-muted-foreground">No players in these squads yet.</p> : (
              <ol className="divide-y divide-border">
                {Array.from({ length: longest }, (_, i) => {
                  const [x, y] = [home.players[i], away.players[i]];
                  const better = x && y ? betterSide(marketValueAmount(x.marketValue), marketValueAmount(y.marketValue)) : null;
                  const cell = (p: Player | undefined, side: "home" | "away") => p ? (
                    <Link to="/players/$playerSlug" params={{ playerSlug: p.slug }} className={cn("min-w-0 py-2 text-sm hover:text-primary", side === "away" && "text-right")}>
                      <span className="block truncate font-semibold">{p.name}</span>
                      <span className={cn("num text-xs font-bold", better === side ? "text-primary" : "text-muted-foreground")}>{p.marketValue ?? "Not set"}</span>
                    </Link>
                  ) : <span className={cn("py-2 text-sm text-muted-foreground", side === "away" && "text-right")}>–</span>;
                  return (
                    <li key={i} className="grid grid-cols-[minmax(0,1fr)_1.75rem_minmax(0,1fr)] items-center gap-2">
                      {cell(x, "home")}
                      <span className="num text-center text-xs text-muted-foreground">{i + 1}</span>
                      {cell(y, "away")}
                    </li>
                  );
                })}
              </ol>
            )}
            <p className="mt-3 text-xs text-muted-foreground">Average value divides the total by the number of players, or by 5 if a club has fewer. Super value is the average of a club's five most valuable players.</p>
          </div>
        </Card>

        <Card title="Form">
          <div className="space-y-3 px-4 py-4">
            {sides.map((club) => (
              <div key={club.slug} className="flex items-center justify-between gap-3 text-sm">
                <ClubLink slug={club.slug} className="font-semibold"><span className="truncate">{teamName(club.slug)}</span></ClubLink>
                {club.recent.length > 0 ? <TableForm matches={recent} teamSlug={club.slug} /> : <span className="text-xs text-muted-foreground">No matches yet</span>}
              </div>
            ))}
          </div>
          <div role="table" aria-label="Form" className="divide-y divide-border border-t border-border">
            {row("Goals per match, last 5", home.scored, away.scored, oneDecimal)}
            {row("Conceded per match, last 5", home.conceded, away.conceded, oneDecimal, true)}
          </div>
        </Card>

        <Card title="Trophies">
          <div role="table" aria-label="Trophies" className="divide-y divide-border">
            {medalRow("🥇 Champions", home.trophies.gold, away.trophies.gold)}
            {medalRow("🥈 Runners-up", home.trophies.silver, away.trophies.silver)}
            {medalRow("🥉 3rd place", home.trophies.bronze, away.trophies.bronze)}
            <CompareRow label="🏅 Player awards" home={home.awards.length} away={away.awards.length} better={betterSide(home.awards.length, away.awards.length)} />
          </div>
          {(home.awards.length > 0 || away.awards.length > 0) && (
            <div className="grid grid-cols-2 gap-4 border-t border-border px-4 py-4 text-xs">
              {sides.map((club, side) => (
                <ul key={club.slug} className={cn("space-y-2", side === 1 && "text-right")}>
                  {club.awards.map((w) => (
                    <li key={`${w.season}-${w.award}-${w.playerId}`}>
                      <WinnerName player={raw.players.find((p) => p.id === w.playerId)} />
                      <span className="text-muted-foreground">{AWARD_TITLES[w.award]}, S{w.season}</span>
                    </li>
                  ))}
                </ul>
              ))}
            </div>
          )}
        </Card>

        <Card title="Key players">
          <div className="grid grid-cols-2 gap-4 px-4 py-4">
            {([0, 1] as const).map((side) => {
              const club = sides[side]!;
              return club.key ? (
                <div key={side} className="flex min-w-0 flex-col items-center gap-2">
                  <Link to="/players/$playerSlug" params={{ playerSlug: club.key.player.slug }} aria-label={`View stats for ${club.key.player.name}`} className="num flex size-14 items-center justify-center rounded-full border-2 border-primary bg-surface-muted text-lg font-black hover:text-primary">{club.key.player.jerseyNumber ?? "–"}</Link>
                  <span className="text-xs text-muted-foreground">{club.key.player.position ?? "Position not set"}</span>
                  <select aria-label={`Key player for ${teamName(club.slug)}`} className={selectClass} value={club.key.player.slug} onChange={(e) => pickPlayer(side, e.target.value)}>
                    {club.players.map((p) => <option key={p.id} value={p.slug}>{p.name}</option>)}
                  </select>
                </div>
              ) : <p key={side} className="py-6 text-center text-sm text-muted-foreground">No players in this squad yet.</p>;
            })}
          </div>
          {home.key && away.key && (
            <>
              <div role="table" aria-label="Key players" className="divide-y divide-border border-t border-border">
                {row("Market value", Math.max(0, marketValueAmount(home.key.player.marketValue)), Math.max(0, marketValueAmount(away.key.player.marketValue)), formatCr)}
                {row("Goals", home.key.stats.goals, away.key.stats.goals)}
                {row("Assists", home.key.stats.assists, away.key.stats.assists)}
                {row("Total G/A", home.key.stats.goals + home.key.stats.assists, away.key.stats.goals + away.key.stats.assists)}
                {row("G/A in last 5", home.key.recent.goals + home.key.recent.assists, away.key.recent.goals + away.key.recent.assists)}
                {row("Player of the match", home.key.stats.potm, away.key.stats.potm)}
                {row("Web rating", ratingOf(home.key.player.id, "all"), ratingOf(away.key.player.id, "all"))}
                {row("Matches", home.key.stats.appearances, away.key.stats.appearances)}
                {row("Awards", home.key.awards, away.key.awards)}
              </div>
              <p className="border-t border-border px-4 py-3 text-xs text-muted-foreground">Each club starts with its player in the best form. Stats cover every season from Season 2.</p>
            </>
          )}
        </Card>

        {a && b && <HeadToHead everySeason match={{ id: "", season, date: "", homeSlug: a, awaySlug: b, status: "upcoming", homeGoals: null, awayGoals: null }} />}
      </div>
    </AppShell>
  );
}

function WinnerName({ player }: { player: { slug: string; name: string } | undefined }) {
  if (!player) return <span className="block font-semibold">Unknown</span>;
  return <Link to="/players/$playerSlug" params={{ playerSlug: player.slug }} className="block font-semibold hover:text-primary">{player.name}</Link>;
}
