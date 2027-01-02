import { offencesIn } from "./season-discipline";
import { useEffect, useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useSeason } from "@/components/season-context";
import { calculatePlayerStatistics } from "@/lib/player-statistics";
import { rosterForSeason, type SeasonRoster } from "@/lib/transfer-deals";
import { SQUAD_RULES_FROM_SEASON, squadMembership, registeredIn } from "@/lib/squad-membership";
import { useClubs } from "@/lib/club-data";
import { PENALTY_EVENT_LABELS,
  computeStandings,
  slugify,
  type Match,
  type MatchGoal,
  type Player,
  type Transfer,
} from "@/lib/league";

export const leagueQueryKey = ["league"] as const;

type RawPlayer = {
  introduced_season?: number;
  id: string;
  slug: string;
  name: string;
  team_slug: string;
  captain: boolean;
  vice_captain: boolean;
  jersey_number: number | null;
  position: string | null;
  market_value: string | null;
  preferred_foot: string | null;
  phone: string | null;
  contact_preference: string | null;
  warnings: number | null;
  matches_banned: number | null;
  loan_from_slug?: string | null;
  loan_until?: string | null;
};

type RawMatch = {
  id: string;
  season: number;
  round: string | null;
  matchday: number;
  kickoff: string;
  venue: string | null;
  home_slug: string;
  away_slug: string;
  status: string;
  home_goals: number | null;
  away_goals: number | null;
  potm_player_id: string | null;
  home_formation: string;
  away_formation: string;
  live_period: string;
  period_started_at: string | null;
  extra_time_first: number;
  extra_time_second: number;
  shootout?: unknown;
};

type RawGoal = {
  id: string;
  match_id: string;
  minute: number | null;
  scorer_id: string;
  assist_id: string | null;
  is_penalty: boolean;
  is_own_goal: boolean;
  created_at?: string;
};

type RawLineup = { id: string; match_id: string; player_id: string; side: "home" | "away"; role: "starter" | "substitute"; position_index: number; played: boolean; is_replacement: boolean; saves?: number | null; goals_conceded?: number | null };
type RawSave = { id: string; match_id: string; player_id: string; minute: number | null; created_at: string };
type RawCard = { id: string; match_id: string; player_id: string; minute: number | null; card_type: "yellow" | "red" | "second_yellow_red"; created_at?: string };
type RawSub = { id: string; match_id: string; player_out_id: string; player_in_id: string; side: string; minute: number | null; created_at?: string };
type RawPenaltyEvent = { id: string; match_id: string; player_id: string; minute: number | null; event_type: "earned" | "missed" | "saved" | "conceded"; created_at?: string };

type RawTransfer = {
  id: string;
  player_id: string;
  from_slug: string | null;
  to_slug: string;
  happened_on: string;
  created_at?: string;
  note: string | null;
  season: number;
  deal_type: "legacy" | "cash" | "swap" | "loan" | "loan_return";
  loan_until?: string | null;
  fee_cr: number | null;
  fee_payer_slug: string | null;
  swap_player_id: string | null;
};

export type RawSnapshot = {
  players: RawPlayer[];
  matches: RawMatch[];
  goals: RawGoal[];
  transfers: RawTransfer[];
  lineups: RawLineup[];
  cards: RawCard[];
  penaltyEvents: RawPenaltyEvent[];
  saveEvents?: RawSave[];
  subs?: RawSub[];
  rosters?: SeasonRoster[];
};

async function fetchLeague(): Promise<RawSnapshot> {
  const [playersRes, matchesRes, goalsRes, transfersRes, lineupsRes, cardsRes, penaltyEventsRes, rostersRes, subsRes, savesRes] = await Promise.all([
    supabase.from("players").select("*").order("name"),
    supabase.from("matches").select("*").order("kickoff"),
    supabase.from("match_goals").select("*").order("minute", { nullsFirst: true }),
    supabase.from("transfers").select("*").order("happened_on", { ascending: false }).order("created_at", { ascending: false }),
    supabase.from("match_lineups").select("*").order("position_index"),
    supabase.from("match_cards").select("*").order("minute", { nullsFirst: true }),
    supabase.from("match_penalty_events").select("*").order("minute", { nullsFirst: true }),
    supabase.from("season_rosters").select("*"),
    supabase.from("match_substitutions").select("*").order("minute", { nullsFirst: true }),
    supabase.from("match_saves").select("*").order("created_at").order("id"),
  ]);
  if (savesRes.error) throw new Error(savesRes.error.message);

  return {
    players: (playersRes.data ?? []) as RawPlayer[],
    matches: (matchesRes.data ?? []) as RawMatch[],
    goals: (goalsRes.data ?? []) as RawGoal[],
    transfers: (transfersRes.data ?? []) as RawTransfer[],
    lineups: (lineupsRes.data ?? []) as RawLineup[],
    cards: (cardsRes.data ?? []) as RawCard[],
    penaltyEvents: (penaltyEventsRes.data ?? []) as RawPenaltyEvent[],
    saveEvents: savesRes.data ?? [],
    rosters: rostersRes.data ?? [],
    subs: (subsRes.data ?? []) as RawSub[],
  };
}

const empty: RawSnapshot = { players: [], matches: [], goals: [], transfers: [], lineups: [], cards: [], penaltyEvents: [] };

// One shared realtime channel for the whole app.
let liveChannel: ReturnType<typeof supabase.channel> | null = null;
const liveListeners = new Set<() => void>();

/**
 * League data for the season the visitor is viewing.
 * Pass "all" to work across every season (used by the admin area).
 */
export function useLeague(scope: "season" | "all" = "season") {
  const queryClient = useQueryClient();
  const { season } = useSeason();
  const { teams, allClubs, loading: clubsLoading } = useClubs();
  const { data, isLoading, isFetching } = useQuery({
    queryKey: leagueQueryKey,
    queryFn: fetchLeague,
    staleTime: 0,
    refetchOnMount: "always",
    refetchOnWindowFocus: true,
    // Live goal sync: poll while a match is live so phones whose realtime connection sleeps still update.
    refetchInterval: (q) => (q.state.data?.matches.some((m) => m.status === "live") ? 3000 : false),
    placeholderData: (prev) => prev,
  });

  // Live updates: any change an admin makes shows up without a refresh.
  useEffect(() => {
    const invalidate = () => {
      void queryClient.invalidateQueries({ queryKey: leagueQueryKey });
    };
    liveListeners.add(invalidate);
    if (!liveChannel) {
      const channel = supabase.channel("league-live");
      for (const table of ["players", "season_rosters", "matches", "match_goals", "transfers", "match_lineups", "match_cards", "match_penalty_events", "match_substitutions"] as const) {
        channel.on("postgres_changes", { event: "*", schema: "public", table }, () => {
          liveListeners.forEach((fn) => fn());
        });
      }
      liveChannel = channel;
      channel.subscribe();
    }
    return () => {
      liveListeners.delete(invalidate);
      if (liveListeners.size === 0 && liveChannel) {
        const channel = liveChannel;
        liveChannel = null;
        void supabase.removeChannel(channel);
      }
    };
  }, [queryClient]);

  const raw = data ?? empty;

  return useMemo(() => {
    const byId = new Map(raw.players.map((p) => [p.id, p]));
    const latestRosterSeason = Math.max(2, ...(raw.rosters ?? []).map((r) => r.season));
    const seasonNumber = Number(season);
    const effectiveScope = scope;
    const selectedRoster = new Map(rosterForSeason(raw.rosters ?? [], seasonNumber).map((r) => [r.player_id, r]));

    const membership = squadMembership(raw.rosters ?? [], seasonNumber);
    // From Season 3 a match uses the club the player had in that match's season.
    const memberships = new Map<number, ReturnType<typeof squadMembership>>();
    const clubIn = (player: RawPlayer | undefined, matchSeason: number): string | null => {
      if (!player) return null;
      if (matchSeason < SQUAD_RULES_FROM_SEASON) return player.team_slug;
      let resolve = memberships.get(matchSeason);
      if (!resolve) memberships.set(matchSeason, (resolve = squadMembership(raw.rosters ?? [], matchSeason)));
      return resolve(player).teamSlug;
    };

    // A past season keeps the market values it had; the current season uses today's value.
    const valueIn = (player: RawPlayer | undefined, matchSeason: number): string | null => {
      if (!player) return null;
      const row = matchSeason < latestRosterSeason ? (raw.rosters ?? []).find((r) => r.season === matchSeason && r.player_id === player.id) : undefined;
      return row?.market_value ?? player.market_value ?? null;
    };

    const buildGoals = (matchId: string, matchSeason: number): MatchGoal[] =>
      raw.goals
        .filter((g) => g.match_id === matchId)
        .map((g) => {
          const scorer = byId.get(g.scorer_id);
          const assist = g.assist_id ? byId.get(g.assist_id) : undefined;
          return {
            id: g.id,
            minute: g.minute,
            scorerId: g.scorer_id,
            scorerSlug: scorer?.slug ?? "",
            scorerName: scorer?.name ?? "Unknown",
            scorerTeamSlug: clubIn(scorer, matchSeason),
            assistId: g.assist_id,
            assistSlug: assist?.slug ?? null,
            assistName: assist?.name ?? null,
            isPenalty: g.is_penalty,
            isOwnGoal: g.is_own_goal,
            recordedAt: g.created_at ?? null,
          };
        })
        .sort((a, b) => (a.minute ?? 999) - (b.minute ?? 999));

    const toMatch = (m: RawMatch): Match => {
      const potm = m.potm_player_id ? byId.get(m.potm_player_id) : undefined;
      return {
        id: m.id,
        season: m.season,
        round: m.round,
        matchday: m.matchday,
        date: m.kickoff,
        homeSlug: m.home_slug,
        awaySlug: m.away_slug,
        venue: m.venue,
        status: m.status === "completed" ? "completed" : m.status === "live" ? "live" : "upcoming",
        livePeriod: (m.live_period ?? "first") as Match["livePeriod"],
        periodStartedAt: m.period_started_at ?? null,
        extraTimeFirst: m.extra_time_first ?? 0,
        extraTimeSecond: m.extra_time_second ?? 0,
        shootout: Array.isArray(m.shootout) ? (m.shootout as NonNullable<Match["shootout"]>) : [],
        homeGoals: m.home_goals,
        awayGoals: m.away_goals,
        goals: buildGoals(m.id, m.season),
        lineups: raw.lineups.filter((entry) => entry.match_id === m.id).map((entry) => {
          const player = byId.get(entry.player_id);
          return { id: entry.id, playerId: entry.player_id, playerSlug: player?.slug ?? "", playerName: player?.name ?? "Unknown", playerTeamSlug: clubIn(player, m.season), jerseyNumber: player?.jersey_number ?? null, marketValue: valueIn(player, m.season), captain: player?.captain ?? false, viceCaptain: player?.vice_captain ?? false, side: entry.side, role: entry.role, positionIndex: entry.position_index, saves: (entry as { saves?: number | null }).saves ?? null, goalsConceded: entry.goals_conceded ?? null, played: entry.played, isReplacement: entry.is_replacement };
        }),
        cards: raw.cards.filter((entry) => entry.match_id === m.id).map((entry) => {
          const player = byId.get(entry.player_id);
          const side = raw.lineups.find((lineup) => lineup.match_id === m.id && lineup.player_id === entry.player_id)?.side ?? (clubIn(player, m.season) === m.away_slug ? "away" : "home");
          return { id: entry.id, playerId: entry.player_id, playerName: player?.name ?? "Unknown", side, minute: entry.minute, cardType: entry.card_type, recordedAt: entry.created_at ?? null };
        }),
        penaltyEvents: raw.penaltyEvents.filter((entry) => entry.match_id === m.id).map((entry) => {
          const player = byId.get(entry.player_id);
          const side = raw.lineups.find((lineup) => lineup.match_id === m.id && lineup.player_id === entry.player_id)?.side ?? (clubIn(player, m.season) === m.away_slug ? "away" : "home");
          return { id: entry.id, playerId: entry.player_id, playerName: player?.name ?? "Unknown", side, minute: entry.minute, eventType: entry.event_type, recordedAt: entry.created_at ?? null };
        }),
        saveEvents: m.season < 3 ? [] : (raw.saveEvents ?? []).filter((entry) => entry.match_id === m.id).map((entry) => ({ id: entry.id, playerId: entry.player_id, playerName: byId.get(entry.player_id)?.name ?? "Unknown", side: raw.lineups.find((l) => l.match_id === m.id && l.player_id === entry.player_id)?.side ?? "home", minute: entry.minute, recordedAt: entry.created_at })),
        substitutions: (raw.subs ?? []).filter((e) => e.match_id === m.id).map((e) => ({ id: e.id, side: e.side === "away" ? "away" as const : "home" as const, minute: e.minute, recordedAt: e.created_at ?? null, playerOutId: e.player_out_id, playerOutName: byId.get(e.player_out_id)?.name ?? "Unknown", playerInId: e.player_in_id, playerInName: byId.get(e.player_in_id)?.name ?? "Unknown" })),
        homeFormation: m.home_formation,
        awayFormation: m.away_formation,
        potmId: m.potm_player_id,
        potmSlug: potm?.slug ?? null,
        potmName: potm?.name ?? null,
        potmTeamSlug: clubIn(potm, m.season),
      };
    };

    const allMatches = raw.matches.map(toMatch);
    const matches =
      effectiveScope === "all" ? allMatches : allMatches.filter((m) => m.season === seasonNumber);

    // Player stats only count the matches in scope.
    const statData = { ...raw, matches: raw.matches.filter((m) => effectiveScope === "all" || m.season === seasonNumber) };

    // Timelag: a season with roster rows lists only the players registered in it, so removing a player from one season leaves others intact.
    const seasonRows = (raw.rosters ?? []).filter((r) => r.season === seasonNumber);
    const inSeason = registeredIn(raw.rosters ?? [], seasonNumber);
    const players: Player[] = raw.players.filter((p) => effectiveScope === "all" || inSeason(p)).map((p) => ({
      id: p.id,
      slug: p.slug,
      name: p.name,
      ...membership(p),
      squadOrder: selectedRoster.get(p.id)?.squad_order ?? null,
      jerseyNumber: p.jersey_number,
      position: p.position ?? null,
      marketValue: seasonNumber < latestRosterSeason && effectiveScope !== "all" ? selectedRoster.get(p.id)?.market_value ?? p.market_value ?? null : p.market_value ?? null,
      preferredFoot: p.preferred_foot ?? null,
      phone: p.phone ?? null,
      contactPreference: p.contact_preference === "call" || p.contact_preference === "whatsapp" || p.contact_preference === "both" ? p.contact_preference : null,
      ...offencesIn(p, effectiveScope === "all" ? "all" : seasonNumber),
      ...calculatePlayerStatistics(p.id, statData),
    }));

    const transfers: Transfer[] = raw.transfers.filter((t) => effectiveScope === "all" || t.season === seasonNumber).map((t) => {
      const p = byId.get(t.player_id);
      const swap = t.swap_player_id ? byId.get(t.swap_player_id) : undefined;
      return {
        id: t.id,
        playerId: t.player_id,
        playerName: p?.name ?? "Unknown",
        playerSlug: p?.slug ?? slugify(p?.name ?? "unknown"),
        fromSlug: t.from_slug,
        toSlug: t.to_slug,
        date: t.happened_on,
        note: t.note,
        season: t.season,
        dealType: t.deal_type ?? "legacy",
        feeCr: t.fee_cr === null ? null : Number(t.fee_cr),
        feePayerSlug: t.fee_payer_slug,
        swapPlayerId: t.swap_player_id,
        swapPlayerName: swap?.name ?? null,
        swapPlayerSlug: swap?.slug ?? null,
        loanUntil: t.loan_until ?? null,
      };
    });

    // League matches feed the table; knockouts (rounds) are listed separately.
    const leagueMatches = matches.filter((m) => !m.round);
    const knockouts = matches.filter((m) => !!m.round);

    return {
      loading: isLoading || clubsLoading,
      refreshing: isFetching,
      season: seasonNumber,
      seasonHasSquads: seasonRows.length > 0,
      /** False until the database has a place to store each club's player order. */
      canSaveHierarchy: (raw.rosters ?? []).some((r) => "squad_order" in r),
      teams,
      allClubs,
      players,
      matches: leagueMatches,
      allMatches,
      knockouts,
      transfers,
      standings: computeStandings(leagueMatches, teams),
      matchdays: [...new Set(leagueMatches.map((m) => m.matchday))].sort((a, b) => a - b),
      completedMatches: leagueMatches.filter((m) => m.status === "completed"),
      upcomingMatches: leagueMatches.filter((m) => m.status === "upcoming"),
      getPlayer: (slug: string) => players.find((p) => p.slug === slug),
      getPlayerById: (id: string) => players.find((p) => p.id === id),
      getMatch: (id: string) => allMatches.find((m) => m.id === id),
      squad: (teamSlug: string) => players.filter((p) => p.inSquad && p.teamSlug === teamSlug),
      teamMatches: (teamSlug: string) =>
        leagueMatches.filter((m) => m.homeSlug === teamSlug || m.awaySlug === teamSlug),
      playerContributions: (slug: string) =>
        matches
          .filter(
            (m) =>
              m.status === "completed" &&
              !m.lineups.some((entry) => entry.playerSlug === slug && entry.isReplacement) &&
              (m.goals.some((g) => g.scorerSlug === slug || g.assistSlug === slug) ||
                m.potmSlug === slug ||
                m.cards.some((event) => event.playerId === players.find((p) => p.slug === slug)?.id) ||
                m.penaltyEvents.some((event) => event.playerId === players.find((p) => p.slug === slug)?.id)),
          )
          .map((m) => ({
            match: m,
            lines: [
              ...m.goals
                .filter((g) => g.scorerSlug === slug)
                .map((g) => ({ minute: g.minute, label: g.isOwnGoal ? "Own goal" : g.isPenalty ? "Penalty goal" : "Goal" })),
              ...m.goals
                .filter((g) => g.assistSlug === slug && !g.isOwnGoal)
                .map((g) => ({ minute: g.minute, label: `Assist · ${g.scorerName}` })),
              ...(m.potmSlug === slug ? [{ minute: null, label: "Player of the match" }] : []),
              ...m.cards.filter((event) => event.playerId === players.find((p) => p.slug === slug)?.id).map((event) => ({ minute: event.minute, label: event.cardType === "second_yellow_red" ? "Second yellow, red card" : event.cardType === "red" ? "Red card" : "Yellow card" })),
              ...m.penaltyEvents.filter((event) => event.playerId === players.find((p) => p.slug === slug)?.id).map((event) => ({ minute: event.minute, label: PENALTY_EVENT_LABELS[event.eventType] })),
            ],
          })),
    };
  }, [raw, isLoading, isFetching, scope, season, teams, allClubs, clubsLoading]);
}

/** True once the seasons, clubs and league data have all loaded (or finished trying), so nothing built-in is ever shown. */
export function useLeagueReady(): boolean {
  const { ready: seasonReady } = useSeason();
  const { loading: clubsLoading } = useClubs();
  const { isPending } = useQuery({ queryKey: leagueQueryKey, queryFn: fetchLeague, staleTime: Infinity });
  return seasonReady && !clubsLoading && !isPending;
}

/** Raw league snapshot for pages that compute their own scoped statistics. Shares the league query cache. */
export function useLeagueRaw(): RawSnapshot {
  const { data } = useQuery({
    queryKey: leagueQueryKey,
    queryFn: fetchLeague,
    staleTime: 0,
    refetchOnMount: "always",
    placeholderData: (prev) => prev,
  });
  return data ?? empty;
}
