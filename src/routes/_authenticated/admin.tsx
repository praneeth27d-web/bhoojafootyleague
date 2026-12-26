import { AwardPicksAdmin } from "@/components/award-picks-admin";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, type ReactNode } from "react";
import { AppShell, Card } from "@/components/app-shell";
import { UndoBar } from "@/components/undo-bar";
import { AdminPlayerDetails } from "@/components/admin-player-details";
import { AdminLineupEditor } from "@/components/admin-lineup-editor";
import { AdminLiveMatch } from "@/components/admin-live-match";
import { PracticeMatch } from "@/components/practice-match";
import { adminDb, adminHistory, useAdminHistory } from "@/lib/admin-db";
import { supabase } from "@/integrations/supabase/client";
import { useSeason } from "@/components/season-context";
import { useClubs } from "@/lib/club-data";
import {
  isoToIstInput,
  istInputToIso,
  slugify,
  type Match,
} from "@/lib/league";
import { leagueQueryKey, useLeague, useLeagueRaw } from "@/lib/league-data";
import { seasonLabel, seasonsQueryKey, useSeasons } from "@/lib/seasons";
import { useAuth } from "@/lib/use-auth";
import { cn } from "@/lib/utils";
import { TransfersAdmin } from "@/components/transfers-admin";
import { FinanceAdmin } from "@/components/finance-admin";
import { DeleteSeason } from "@/components/delete-season";
import { HierarchyAdmin } from "@/components/hierarchy-admin";
import { TeamOfWeekAdmin } from "@/components/team-of-week-admin";
import { ChevronDown } from "lucide-react";
import { DeletePlayer } from "@/components/delete-player";
import { UnassignedPlayers } from "@/components/unassigned-players";
import { marketValueStore, NEW_PAGES_FROM_SEASON, SQUAD_RULES_FROM_SEASON } from "@/lib/squad-membership";

export const Route = createFileRoute("/_authenticated/admin")({
  head: () => ({
    meta: [
      { title: "League Admin — Bhooja Football League" },
      { name: "description", content: "Update BFL results, goalscorers, squads and transfers." },
      { property: "og:title", content: "BFL League Admin" },
      { property: "og:description", content: "Private league management area." },
      { name: "robots", content: "noindex" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AdminPage,
});

const inputClass =
  "w-full rounded-md border border-border bg-surface px-3 py-2 text-sm outline-none transition-colors focus:border-primary";
const btnClass =
  "rounded-md bg-primary px-3 py-2 text-sm font-bold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-60";
const ghostBtn =
  "rounded-md border border-border px-2.5 py-1.5 text-xs font-semibold text-muted-foreground transition-colors hover:bg-accent hover:text-foreground";

const successClass = "text-sm font-semibold text-primary";

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block text-xs font-semibold text-muted-foreground">
      {label}
      <span className="mt-1 block">{children}</span>
    </label>
  );
}

const tabs = ["matches", "squads", "transfers", "finance", "awards", "totw", "practice"] as const;
type Tab = (typeof tabs)[number];

function AdminPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const league = useLeague("all");
  const { seasons, latest } = useSeasons();
  const { season: viewingSeason, setSeason: setViewingSeason } = useSeason();
  const [tab, setTab] = useState<Tab>("matches");
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);
  const [seasonError, setSeasonError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const activeSeason = Number(viewingSeason) || latest;
  const { version } = useAdminHistory();
  // Undoing "Start a new season" can remove the season being edited.
  useEffect(() => {
    if (version > 0 && !seasons.some((s) => s.number === activeSeason)) setViewingSeason(String(latest));
  }, [version, seasons, activeSeason, latest]);

  const refresh = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: leagueQueryKey, refetchType: "all" }),
      queryClient.invalidateQueries({ queryKey: seasonsQueryKey, refetchType: "all" }),
    ]);
  };

  async function startNewSeason() {
    setSeasonError(null);
    setCreating(true);
    const next = latest + 1;
    const { error: err } = await adminDb.from("seasons").insert({ number: next });
    setCreating(false);
    if (err) {
      setSeasonError(err.message);
      return;
    }
    await refresh();
    setViewingSeason(String(next));
  }

  useEffect(() => {
    if (!user) return;
    void supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id)
      .eq("role", "admin")
      .maybeSingle()
      .then(({ data }) => setIsAdmin(!!data));
  }, [user]);

  async function signOut(everywhere = false) {
    if (everywhere && !window.confirm("Sign out of the admin account on every device?")) return;
    await queryClient.cancelQueries();
    queryClient.clear();
    adminHistory.clear();
    await supabase.auth.signOut({ scope: everywhere ? "global" : "local" });
    void navigate({ to: "/table", replace: true });
  }

  return (
    <AppShell
      title="League admin"
      subtitle={user?.email ?? "Update results, squads and transfers"}
      badge={isAdmin === false ? "No access" : "Editing"}
    >
      <Card className="mb-5">
        <div className="flex flex-wrap items-end gap-3 px-4 py-4">
          <Field label="Season you are editing">
            <select
              className={inputClass}
              value={String(activeSeason)}
              onChange={(e) => setViewingSeason(e.target.value)}
            >
              {seasons.map((s) => (
                <option key={s.id} value={String(s.number)}>
                  {seasonLabel(s)}
                </option>
              ))}
            </select>
          </Field>
          <button type="button" className={btnClass} onClick={startNewSeason} disabled={creating}>
            {creating ? "Starting…" : "Start a new season"}
          </button>
          <DeleteSeason
            season={activeSeason}
            onDeleted={async (next) => {
              setViewingSeason(String(next));
              await refresh();
            }}
          />
          <p className="w-full text-xs text-muted-foreground">
            Everything below applies to {`Season ${activeSeason}`}. Starting a new season creates
            Season {latest + 1} with the same clubs and squads, ready for its own fixtures. Only an empty season can be deleted.
          </p>
          <div className="w-full">
            <ErrorNote error={seasonError} />
          </div>
        </div>
      </Card>

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex max-w-full gap-1 overflow-x-auto border-b border-border">
          {tabs.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={cn(
                "whitespace-nowrap border-b-2 px-3 py-2 text-sm font-semibold first-letter:uppercase transition-colors",
                t === tab
                  ? "border-primary text-primary"
                  : "border-transparent text-muted-foreground hover:text-foreground",
              )}
            >
              {t === "totw" ? "Team of the week" : t === "practice" ? "Practice match" : t}
            </button>
          ))}
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => signOut(true)} className={ghostBtn}>
            Sign out all devices
          </button>
          <button type="button" onClick={() => signOut()} className={ghostBtn}>
            Sign out
          </button>
        </div>
      </div>

      {isAdmin === false && (
        <Card className="mb-5">
          <p className="px-4 py-4 text-sm text-destructive">
            This account is not the league admin, so changes will be rejected.
          </p>
        </Card>
      )}

      {tab !== "practice" && <UndoBar />}

      <div className="space-y-5">
        {tab === "matches" && (
          <MatchesAdmin league={league} refresh={refresh} activeSeason={activeSeason} />
        )}
        {tab === "squads" && <SquadsAdmin league={league} refresh={refresh} />}
        {tab === "transfers" && <TransfersAdmin league={league} refresh={refresh} activeSeason={activeSeason} />}
        {tab === "finance" && <FinanceAdmin activeSeason={activeSeason} />}
        {tab === "totw" && <TeamOfWeekAdmin key={activeSeason} season={activeSeason} players={league.players} />}
        {tab === "practice" && <PracticeMatch key={activeSeason} />}
        {tab === "awards" && <AwardPicksAdmin season={league.season} players={league.players} />}
      </div>
    </AppShell>
  );
}

type League = ReturnType<typeof useLeague>;
type AdminProps = { league: League; refresh: () => Promise<void> };

function ErrorNote({ error }: { error: string | null }) {
  if (!error) return null;
  return <p className="text-sm font-semibold text-destructive">{error}</p>;
}

function MatchesAdmin({
  league,
  refresh,
  activeSeason,
}: AdminProps & { activeSeason: number }) {
  const { season: clubSeason } = useSeason();
  const { teams, teamName } = useClubs(Number(clubSeason) || undefined);
  const [error, setError] = useState<string | null>(null);
  const season = activeSeason;
  const [round, setRound] = useState("");
  const [matchday, setMatchday] = useState(1);
  const [home, setHome] = useState(teams[0]?.slug ?? "");
  const [away, setAway] = useState(teams[1]?.slug ?? "");
  const [kickoff, setKickoff] = useState("");
  const [venue, setVenue] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  // Forms start again from the saved values after an undo or redo.
  const { version } = useAdminHistory();
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState<string | null>(null);

  async function addMatch(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    setError(null);
    setSuccess(null);
    if (home === away) {
      setError("Pick two different teams.");
      return;
    }
    const kickoffIso = istInputToIso(kickoff);
    if (!kickoffIso) {
      setError("Choose a valid kick-off date and time in IST.");
      return;
    }
    setSaving(true);
    const { error: err } = await adminDb.from("matches").insert({
      season,
      round: round.trim() || null,
      matchday: round.trim() ? 1 : matchday,
      home_slug: home,
      away_slug: away,
      kickoff: kickoffIso,
      venue: venue.trim() || null,
      status: "upcoming",
    });
    setSaving(false);
    if (err) setError(err.message);
    else {
      setVenue("");
      setKickoff("");
      setRound("");
      await refresh();
      setSuccess("Fixture added and published.");
    }
  }

  async function removeMatch(id: string) {
    if (!window.confirm("Delete this fixture? All of its goals, lineups, cards and penalty events are removed with it.")) return;
    const { error: err } = await adminDb.from("matches").delete().eq("id", id);
    if (err) setError(err.message);
    else await refresh();
  }

  return (
    <>
      <Card title={`Add a fixture to Season ${season}`}>
        <form onSubmit={addMatch} className="grid gap-3 px-4 py-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="Round (optional — use for Final or Semi-Final)">
            <select
              className={inputClass}
              value={round}
              onChange={(e) => setRound(e.target.value)}
            >
              <option value="">League match</option>
              <option value="Semi-Final">Semi-Final</option>
              <option value="3rd Place">3rd Place</option>
              <option value="Final">Final</option>
            </select>
          </Field>
          <Field label={round ? "Matchday (not used for knockouts)" : "Matchday"}>
            <input
              type="number"
              min={1}
              className={inputClass}
              value={matchday}
              onChange={(e) => setMatchday(Number(e.target.value))}
              disabled={Boolean(round)}
            />
          </Field>
          <Field label="Home team">
            <select className={inputClass} value={home} onChange={(e) => setHome(e.target.value)}>
              {teams.map((t) => (
                <option key={t.slug} value={t.slug}>
                  {t.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Away team">
            <select className={inputClass} value={away} onChange={(e) => setAway(e.target.value)}>
              {teams.map((t) => (
                <option key={t.slug} value={t.slug}>
                  {t.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Kick-off (Indian Standard Time)">
            <input
              type="datetime-local"
              required
              className={inputClass}
              value={kickoff}
              onChange={(e) => setKickoff(e.target.value)}
            />
          </Field>
          <Field label="Location">
            <input
              className={inputClass}
              placeholder="e.g. Bhooja Ground"
              value={venue}
              onChange={(e) => setVenue(e.target.value)}
            />
          </Field>
          <div className="flex items-end">
            <button type="submit" className={btnClass} disabled={saving}>
              {saving ? "Adding…" : "Add fixture"}
            </button>
          </div>
          <div className="sm:col-span-2 lg:col-span-3">
            <ErrorNote error={error} />
            {success && <p className={successClass}>{success}</p>}
          </div>
        </form>
      </Card>

      {[season].map((s) => {
        const list = league.allMatches.filter((m) => m.season === s);
        return (
          <Card key={s} title={`Season ${s} matches (${list.length})`}>
            {list.length === 0 ? (
              <p className="px-4 py-8 text-center text-sm text-muted-foreground">
                No matches for this season yet.
              </p>
            ) : (
              <ul className="divide-y divide-border">
                {list.map((m) => (
                  <li key={m.id} className="px-4 py-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="text-sm font-semibold">
                        {m.round ? m.round : `MD${m.matchday}`} · {teamName(m.homeSlug)}{" "}
                        {m.status === "completed" ? m.homeGoals : ""}
                        {m.status === "completed" ? "–" : m.status === "live" ? " (LIVE) " : " vs "}
                        {m.status === "completed" ? m.awayGoals : ""} {teamName(m.awaySlug)}
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          className={ghostBtn}
                          onClick={() => setOpenId(openId === m.id ? null : m.id)}
                        >
                          {openId === m.id ? "Close" : "Edit match"}
                        </button>
                        <button type="button" className={ghostBtn} onClick={() => removeMatch(m.id)}>
                          Delete
                        </button>
                      </div>
                    </div>
                    {openId === m.id && <MatchEditor key={version} match={m} league={league} refresh={refresh} />}
                  </li>
                ))}
              </ul>
            )}
          </Card>
        );
      })}
    </>
  );
}


function MatchEditor({ match, league, refresh }: { match: Match } & AdminProps) {
  const { season: clubSeason } = useSeason();
  const { teams, teamName } = useClubs(Number(clubSeason) || undefined);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [saving, setSaving] = useState<string | null>(null);
  const [homeGoals, setHomeGoals] = useState(match.homeGoals ?? 0);
  const [awayGoals, setAwayGoals] = useState(match.awayGoals ?? 0);
  const [status, setStatus] = useState(match.status);
  const [potm, setPotm] = useState(match.potmId ?? "");
  // The live match controls change the result while this form is open. Without this, Save result would put the old
  // status and score back and wipe the match.
  useEffect(() => setStatus(match.status), [match.status]);
  useEffect(() => setHomeGoals(match.homeGoals ?? 0), [match.homeGoals]);
  useEffect(() => setAwayGoals(match.awayGoals ?? 0), [match.awayGoals]);
  const [scorer, setScorer] = useState("");
  const [assist, setAssist] = useState("");
  const [minute, setMinute] = useState("");
  const [isPenalty, setIsPenalty] = useState(false);
  const [isOwnGoal, setIsOwnGoal] = useState(false);
  // Fixture details
  const [season, setSeason] = useState(match.season);
  const [round, setRound] = useState(match.round ?? "");
  const [matchday, setMatchday] = useState(match.matchday);
  const [home, setHome] = useState(match.homeSlug);
  const [away, setAway] = useState(match.awaySlug);
  const [kickoff, setKickoff] = useState(isoToIstInput(match.date));
  const [venue, setVenue] = useState(match.venue ?? "");

  const { seasons } = useSeasons();

  const involved = league.players.filter((p) => p.teamSlug === home || p.teamSlug === away);
  const allPlayers = league.players;

  async function saveDetails() {
    if (saving) return;
    setError(null);
    setSuccess(null);
    if (home === away) {
      setError("Pick two different teams.");
      return;
    }
    const kickoffIso = istInputToIso(kickoff);
    if (!kickoffIso) {
      setError("Choose a valid kick-off date and time in IST.");
      return;
    }
    setSaving("fixture");
    const { error: err } = await adminDb
      .from("matches")
      .update({
        season,
        round: round.trim() || null,
        matchday: round.trim() ? 1 : matchday,
        home_slug: home,
        away_slug: away,
        kickoff: kickoffIso,
        venue: venue.trim() || null,
      })
      .eq("id", match.id);
    setSaving(null);
    if (err) setError(err.message);
    else {
      await refresh();
      setSuccess("Fixture changes published.");
    }
  }


  async function saveResult() {
    if (saving) return;
    setError(null);
    setSuccess(null);
    setSaving("result");
    const { error: err } = await adminDb
      .from("matches")
      .update({
        status,
        home_goals: status === "upcoming" ? null : homeGoals,
        away_goals: status === "upcoming" ? null : awayGoals,
        potm_player_id: potm || null,
      })
      .eq("id", match.id);
    setSaving(null);
    if (err) setError(err.message);
    else {
      await refresh();
      setSuccess("Result and player statistics published.");
    }
  }

  async function addGoal() {
    if (saving) return;
    setError(null);
    setSuccess(null);
    if (!scorer) {
      setError("Choose who scored.");
      return;
    }
    setSaving("goal");
    const { error: err } = await adminDb.from("match_goals").insert({
      match_id: match.id,
      scorer_id: scorer,
      assist_id: assist || null,
      minute: minute ? Number(minute) : null,
      is_penalty: isPenalty,
      is_own_goal: isOwnGoal,
    });
    setSaving(null);
    if (err) setError(err.message);
    else {
      setScorer("");
      setAssist("");
      setMinute("");
      setIsPenalty(false);
      setIsOwnGoal(false);
      await refresh();
      setSuccess("Goal and assist published.");
    }
  }

  async function removeGoal(id: string) {
    if (!window.confirm("Delete this goal record?")) return;
    const { error: err } = await adminDb.from("match_goals").delete().eq("id", id);
    if (err) setError(err.message);
    else await refresh();
  }

  return (
    <div className="mt-3 space-y-4 rounded-md border border-border bg-surface-muted p-3">
      <div>
        <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-muted-foreground">
          Fixture details
        </h3>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Season">
            <select
              className={inputClass}
              value={String(season)}
              onChange={(e) => setSeason(Number(e.target.value))}
            >
              {seasons.map((s) => (
                <option key={s.id} value={String(s.number)}>
                  {seasonLabel(s)}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Round (optional)">
            <select
              className={inputClass}
              value={round}
              onChange={(e) => setRound(e.target.value)}
            >
              <option value="">League match</option>
              <option value="Semi-Final">Semi-Final</option>
              <option value="3rd Place">3rd Place</option>
              <option value="Final">Final</option>
            </select>
          </Field>
          <Field label={round ? "Matchday (not used for knockouts)" : "Matchday"}>
            <input
              type="number"
              min={1}
              className={inputClass}
              value={matchday}
              onChange={(e) => setMatchday(Number(e.target.value))}
              disabled={Boolean(round)}
            />
          </Field>
          <Field label="Kick-off (Indian Standard Time)">
            <input
              type="datetime-local"
              className={inputClass}
              value={kickoff}
              onChange={(e) => setKickoff(e.target.value)}
            />
          </Field>
          <Field label="Home team">
            <select className={inputClass} value={home} onChange={(e) => setHome(e.target.value)}>
              {teams.map((t) => (
                <option key={t.slug} value={t.slug}>
                  {t.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Away team">
            <select className={inputClass} value={away} onChange={(e) => setAway(e.target.value)}>
              {teams.map((t) => (
                <option key={t.slug} value={t.slug}>
                  {t.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Location">
            <input
              className={inputClass}
              value={venue}
              onChange={(e) => setVenue(e.target.value)}
            />
          </Field>
          <div className="flex items-end">
            <button type="button" className={btnClass} onClick={saveDetails} disabled={Boolean(saving)}>
              {saving === "fixture" ? "Saving…" : "Save fixture"}
            </button>
          </div>
        </div>
      </div>

      <AdminLiveMatch match={match} refresh={refresh} />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Status">
          <select
            className={inputClass}
            value={status}
            onChange={(e) => setStatus(e.target.value as Match["status"])}
          >
            <option value="upcoming">Upcoming</option>
            <option value="live">Live</option>
            <option value="completed">Played</option>
          </select>
        </Field>
        <Field label={`${teamName(match.homeSlug)} goals`}>
          <input
            type="number"
            min={0}
            className={inputClass}
            value={homeGoals}
            onChange={(e) => setHomeGoals(Number(e.target.value))}
          />
        </Field>
        <Field label={`${teamName(match.awaySlug)} goals`}>
          <input
            type="number"
            min={0}
            className={inputClass}
            value={awayGoals}
            onChange={(e) => setAwayGoals(Number(e.target.value))}
          />
        </Field>
        <Field label="Player of the match">
          <select className={inputClass} value={potm} onChange={(e) => setPotm(e.target.value)}>
            <option value="">Not awarded</option>
            {allPlayers.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <button type="button" className={btnClass} onClick={saveResult} disabled={Boolean(saving)}>
        {saving === "result" ? "Saving…" : "Save result"}
      </button>

      <div>
        <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-muted-foreground">
          Goals
        </h3>
        {match.goals.length > 0 ? (
          <ul className="mb-3 divide-y divide-border">
            {match.goals.map((g) => (
              <li key={g.id} className="flex items-center justify-between gap-2 py-2 text-sm">
                <span>
                  {g.minute !== null ? `${g.minute}' ` : ""}
                  <span className="font-semibold">{g.scorerName}</span>
                  {g.assistName ? ` (assist: ${g.assistName})` : ""}
                </span>
                <button type="button" className={ghostBtn} onClick={() => removeGoal(g.id)}>
                  Remove
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mb-3 text-sm text-muted-foreground">No goals recorded.</p>
        )}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Scorer">
            <select className={inputClass} value={scorer} onChange={(e) => setScorer(e.target.value)}>
              <option value="">Choose player</option>
              {allPlayers.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} · {teamName(p.teamSlug)}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Assist (optional)">
            <select className={inputClass} value={assist} onChange={(e) => setAssist(e.target.value)}>
              <option value="">No assist</option>
              {allPlayers.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Minute (optional)">
            <input
              type="number"
              min={1}
              className={inputClass}
              value={minute}
              onChange={(e) => setMinute(e.target.value)}
            />
          </Field>
          <label className="flex items-center gap-2 text-xs font-semibold text-muted-foreground"><input type="checkbox" checked={isPenalty} onChange={(e) => setIsPenalty(e.target.checked)} />Penalty goal</label>
          <label className="flex items-center gap-2 text-xs font-semibold text-muted-foreground"><input type="checkbox" checked={isOwnGoal} onChange={(e) => setIsOwnGoal(e.target.checked)} />Own goal</label>
          <div className="flex items-end">
            <button type="button" className={btnClass} onClick={addGoal} disabled={Boolean(saving)}>
              {saving === "goal" ? "Adding…" : "Add goal"}
            </button>
          </div>
        </div>
      </div>
      <AdminLineupEditor match={match} players={allPlayers} refresh={refresh} />
      <ErrorNote error={error} />
      {success && <p className={successClass}>{success}</p>}
    </div>
  );
}

function SquadsAdmin({ league, refresh }: AdminProps) {
  const { season: clubSeason } = useSeason();
  const { teams, teamName } = useClubs(Number(clubSeason) || undefined);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [team, setTeam] = useState(teams[0]?.slug ?? "");
  const [captain, setCaptain] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [openPlayer, setOpenPlayer] = useState<string | null>(null);
  const { version } = useAdminHistory();
  const seasonNumber = Number(clubSeason);
  const { rosters } = useLeagueRaw();

  async function playerDeleted(deletedName: string) {
    await refresh();
    setNotice(`${deletedName} was deleted.`);
  }

  async function addPlayer(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const { error: err } = await adminDb
      .from("players")
      .insert({ name: name.trim(), slug: slugify(name), team_slug: team, captain, introduced_season: Math.max(1, Number(clubSeason) || 1) });
    if (err) setError(err.message);
    else {
      setName("");
      setCaptain(false);
      refresh();
    }
  }

  // Like market values, a past season's captains are kept with that season's squad; the newest season follows the profile.
  async function setRole(id: string, role: { captain: boolean } | { vice_captain: boolean }) {
    setError(null);
    const past = marketValueStore(rosters ?? [], id, seasonNumber).past;
    const { data, error: err } = past
      ? await adminDb.from("season_rosters").update(role).eq("player_id", id).eq("season", seasonNumber).select("id")
      : await adminDb.from("players").update(role).eq("id", id).select("id");
    if (err) setError(err.message);
    else if (!data || data.length === 0) setError("The captain was not saved. Check that you are signed in as the league admin, then try again.");
    else refresh();
  }
  const toggleCaptain = (id: string, value: boolean) => setRole(id, { captain: value });
  const toggleViceCaptain = (id: string, value: boolean) => setRole(id, { vice_captain: value });

  // Timelag: removing a player only drops them from the selected season; earlier seasons keep their record.
  async function removePlayer(id: string) {
    const seasonNo = Number(clubSeason);
    if (!window.confirm(`Remove this player from Season ${seasonNo}? They stay in the league and other seasons keep their record.`)) return;
    const { error: err } = await adminDb.from("season_rosters").delete().eq("player_id", id).eq("season", seasonNo);
    if (err) { setError(err.message); return; }
    await refresh();
  }

  return (
    <>
      <Card title="Add a player">
        <form onSubmit={addPlayer} className="grid gap-3 px-4 py-4 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Name">
            <input
              required
              className={inputClass}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </Field>
          <Field label="Club">
            <select className={inputClass} value={team} onChange={(e) => setTeam(e.target.value)}>
              {teams.map((t) => (
                <option key={t.slug} value={t.slug}>
                  {t.name}
                </option>
              ))}
            </select>
          </Field>
          <label className="flex items-end gap-2 text-xs font-semibold text-muted-foreground">
            <input
              type="checkbox"
              checked={captain}
              onChange={(e) => setCaptain(e.target.checked)}
              className="size-4"
            />
            Captain
          </label>
          <div className="flex items-end">
            <button type="submit" className={btnClass}>
              Add player
            </button>
          </div>
          <div className="sm:col-span-2 lg:col-span-4">
            <ErrorNote error={error} />
          </div>
        </form>
      </Card>

      {notice && <p role="status" className={successClass}>{notice}</p>}

      {seasonNumber >= SQUAD_RULES_FROM_SEASON && league.seasonHasSquads && (
        <UnassignedPlayers
          players={league.players.filter((p) => !p.inSquad)}
          teams={teams}
          season={seasonNumber}
          refresh={refresh}
          onDeleted={playerDeleted}
        />
      )}

      {seasonNumber >= NEW_PAGES_FROM_SEASON && league.seasonHasSquads && (
        <HierarchyAdmin teams={teams} squad={league.squad} season={seasonNumber} canSave={league.canSaveHierarchy} refresh={refresh} />
      )}

      {teams.map((t) => (
        <Card key={t.slug} title={t.name}>
          <ul className="divide-y divide-border">
            {league.squad(t.slug).map((p) => (
              <li key={p.id} className="text-sm">
                <button
                  type="button"
                  aria-expanded={openPlayer === p.id}
                  onClick={() => setOpenPlayer(openPlayer === p.id ? null : p.id)}
                  className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-accent"
                >
                  <span className="font-semibold">
                    {p.name}
                    {p.captain && <span className="ml-2 text-xs text-primary">Captain</span>}
                    {!p.captain && p.viceCaptain && <span className="ml-2 text-xs text-primary">Vice captain</span>}
                  </span>
                  <ChevronDown className={cn("size-4 shrink-0 text-muted-foreground transition-transform", openPlayer === p.id && "rotate-180")} aria-hidden="true" />
                </button>
                {openPlayer === p.id && (
                <div className="px-4 pb-4">
                <span className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    className={ghostBtn}
                    onClick={() => toggleCaptain(p.id, !p.captain)}
                  >
                    {p.captain ? "Remove captain" : "Make captain"}
                  </button>
                  {!p.captain && (
                    <button
                      type="button"
                      className={ghostBtn}
                      onClick={() => toggleViceCaptain(p.id, !p.viceCaptain)}
                    >
                      {p.viceCaptain ? "Remove vice captain" : "Make vice captain"}
                    </button>
                  )}
                  <button type="button" className={ghostBtn} onClick={() => removePlayer(p.id)}>
                    Remove from season
                  </button>
                  <DeletePlayer player={p} onDeleted={playerDeleted} />
                </span>
                <AdminPlayerDetails key={`${p.id}-${seasonNumber}-${version}`} player={p} season={seasonNumber} refresh={refresh} />
                </div>
                )}
              </li>
            ))}
            {league.squad(t.slug).length === 0 && (
              <li className="px-4 py-4 text-sm text-muted-foreground">No players yet.</li>
            )}
          </ul>
        </Card>
      ))}
    </>
  );
}

