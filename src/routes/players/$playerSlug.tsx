import { createFileRoute, Link } from "@tanstack/react-router";
import { Trophy, Star } from "lucide-react";
import { TeamCrest } from "@/components/team-badge";
import { useAwardHistory } from "@/lib/use-award-history";
import { AWARD_ORDER, AWARD_TITLES } from "@/lib/award-history";
import { Streaks } from "@/components/streaks";
import { bestPartner, lethalDuos, playerStreaks } from "@/lib/duos-streaks";
import { formMatches, playerForm } from "@/lib/player-form";
import { SQUAD_RULES_FROM_SEASON } from "@/lib/squad-membership";
import { teamResultStyles } from "@/lib/team-form";
import { formatKickoff } from "@/lib/league";
import { AppShell, Card } from "@/components/app-shell";
import { PlayerCareer } from "@/components/player-career";
import { PlayerDetails } from "@/components/player-details";
import { PlayerContact } from "@/components/player-contact";
import { teamName } from "@/lib/league";
import { useLeague } from "@/lib/league-data";

const prettify = (slug: string) =>
  slug
    .split("-")
    .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
    .join(" ");

export const Route = createFileRoute("/players/$playerSlug")({
  validateSearch: (search: Record<string, unknown>): { tab?: "form" | "career" } => (search["tab"] === "form" || search["tab"] === "career" ? { tab: search["tab"] } : {}),
  head: ({ params }) => {
    const name = prettify(params.playerSlug);
    return {
      meta: [
        { title: `${name} — BFL Stats` },
        {
          name: "description",
          content: `Player profile for ${name} in the Bhooja Football League: goals, assists, G/A and POTM.`,
        },
        { property: "og:title", content: `${name} — BFL` },
        { property: "og:description", content: `Goals, assists, G/A and POTM for ${name}.` },
        { property: "og:type", content: "profile" },
        { name: "twitter:card", content: "summary" },
      ],
    };
  },
  component: PlayerProfile,
});

function PlayerProfile() {
  const { playerSlug } = Route.useParams();
  const { tab } = Route.useSearch();
  const { getPlayer, loading, matches, allMatches, season } = useLeague();
  const { wins } = useAwardHistory();
  const player = getPlayer(playerSlug);

  if (!player) {
    return (
      <AppShell title={prettify(playerSlug)} back>
        <Card>
          <p className="px-4 py-10 text-center text-sm text-muted-foreground">
            {loading ? "Loading player…" : "This player could not be found."}
          </p>
        </Card>
      </AppShell>
    );
  }

  const showCareer = season >= SQUAD_RULES_FROM_SEASON;
  const current = tab === "career" && !showCareer ? "stats" : tab ?? "stats";

  return (
    <AppShell title={player.name} subtitle={teamName(player.teamSlug)} back>
      <div className="max-w-2xl space-y-5">
        <PlayerContact player={player} />
        <div role="tablist" aria-label="Player views" className="flex gap-1 border-b border-border">
          {([["stats", "Player Stats"], ["form", "Form"], ["career", "Career"]] as const).filter(([key]) => key !== "career" || showCareer).map(([key, label]) => {
            const active = current === key;
            return (
              <Link key={key} role="tab" aria-selected={active} to="/players/$playerSlug" params={{ playerSlug }} search={key === "stats" ? {} : { tab: key }} replace
                className={`-mb-px border-b-2 px-3 py-2 text-sm font-semibold ${active ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"}`}>
                {label}
              </Link>
            );
          })}
        </div>
        {current === "career" ? (
          <PlayerCareer player={player} />
        ) : current === "form" ? (
          <PlayerFormList playerId={player.id} season={season} matches={formMatches(allMatches, matches, season, SQUAD_RULES_FROM_SEASON)} />
        ) : (
          <>
            {season >= SQUAD_RULES_FROM_SEASON && <PlayerHighlights playerId={player.id} matches={allMatches.filter((m) => m.season === season)} />}
            <PlayerAwards wins={wins.filter((w) => w.playerId === player.id)} />
            <Card title="Player details">
              <div className="px-4 py-4">
                <PlayerDetails key={player.slug} player={player} />
              </div>
            </Card>
          </>
        )}
      </div>
    </AppShell>
  );
}

/** Active streaks and the teammate this player combines with most, for the season being viewed. */
function PlayerHighlights({ playerId, matches }: { playerId: string; matches: ReturnType<typeof useLeague>["matches"] }) {
  const { players: everyone } = useLeague("all");
  const streaks = playerStreaks(playerForm(playerId, matches));
  const best = bestPartner(lethalDuos(matches), playerId);
  const partner = best && everyone.find((p) => p.id === best.partnerId);
  if (streaks.length === 0 && !partner) return null;
  return (
    <Card title="In form">
      <div className="space-y-3 px-4 py-4">
        <Streaks items={streaks} />
        {best && partner && (
          <p className="text-sm">
            <span className="text-muted-foreground">Best partner: </span>
            <Link to="/players/$playerSlug" params={{ playerSlug: partner.slug }} className="font-semibold hover:text-primary">{partner.name}</Link>
            <span className="num text-muted-foreground"> · {best.goals} {best.goals === 1 ? "goal" : "goals"} together</span>
          </p>
        )}
      </div>
    </Card>
  );
}

function PlayerAwards({ wins }: { wins: ReturnType<typeof useAwardHistory>["wins"] }) {
  const grouped = AWARD_ORDER.map((award) => ({ award, seasons: wins.filter((w) => w.award === award).map((w) => w.season).sort((a, b) => a - b) })).filter((g) => g.seasons.length);
  return (
    <Card title="Awards">
      {grouped.length ? (
        <ul className="divide-y divide-border">
          {grouped.map(({ award, seasons }) => (
            <li key={award} className="flex items-center gap-3 px-4 py-3">
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary/15 text-primary"><Trophy className="size-4" aria-hidden="true" /></span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold">{AWARD_TITLES[award]}</p>
                <p className="text-xs text-muted-foreground">{seasons.map((n) => `Season ${n}`).join(", ")}</p>
              </div>
              <span className="num text-sm font-bold text-primary">×{seasons.length}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="px-4 py-5 text-sm text-muted-foreground">No awards won yet. Awards are given once a season is finished.</p>
      )}
    </Card>
  );
}

function PlayerFormList({ playerId, season, matches }: { playerId: string; season: number; matches: ReturnType<typeof useLeague>["matches"] }) {
  const form = playerForm(playerId, matches);
  return (
    <Card title="Form">
      {form.length ? (
        <ul className="divide-y divide-border">
          {form.map((f) => (
            <li key={f.match.id}>
              <Link to="/matches/$matchId" params={{ matchId: f.match.id }} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-3 hover:bg-accent">
                <div className="flex min-w-0 items-center gap-3">
                  <TeamCrest slug={f.opponentSlug} className="size-7 shrink-0" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">vs {teamName(f.opponentSlug)}</p>
                    <p className="text-xs text-muted-foreground">{formatKickoff(f.match.date)}</p>
                    {f.match.season < season && <span className="mt-1 inline-block rounded bg-muted px-1.5 py-0.5 text-[10px] font-bold text-muted-foreground">Last season · Season {f.match.season}</span>}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2 text-xs font-semibold">
                  <span className={`num rounded px-1.5 py-0.5 ${teamResultStyles[f.result].classes}`} aria-label={teamResultStyles[f.result].label}>{f.goalsFor}–{f.goalsAgainst}</span>
                  <span className="num w-10 text-right" aria-label={`${f.goals} goals`}>{f.goals} G</span>
                  <span className="num w-10 text-right" aria-label={`${f.assists} assists`}>{f.assists} A</span>
                  <span className="w-14 text-right">{f.potm ? <span className="inline-flex items-center gap-1 text-primary"><Star className="size-3.5 fill-current" aria-hidden="true" />POTM</span> : <span className="text-muted-foreground">—</span>}</span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="px-4 py-5 text-sm text-muted-foreground">{season >= SQUAD_RULES_FROM_SEASON ? "No completed matches played this season or last season." : "No completed matches played this season."}</p>
      )}
    </Card>
  );
}
