import { useMemo, useRef, useState } from "react";
import { AdminLiveMatch } from "@/components/admin-live-match";
import { Card } from "@/components/app-shell";
import { MatchView } from "@/components/match-view";
import { Button } from "@/components/ui/button";
import { bestLineup } from "@/lib/best-lineup";
import { useClubs } from "@/lib/club-data";
import type { Match } from "@/lib/league";
import { useLeague } from "@/lib/league-data";
import type { MatchStore } from "@/lib/match-store";
import { addPracticeCard, addPracticeGoal, addPracticePenalty, addPracticeSave, removePracticeSave, createPracticeMatch, markPracticePlayed, patchPractice, removePractice, skipMinutes, type PracticeKind } from "@/lib/practice-match";
import { SQUAD_RULES_FROM_SEASON } from "@/lib/squad-membership";

const selectClass = "w-full rounded-md border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-primary";

/** A pretend live match for trying everything out. It is kept on this page only and is never saved. */
export function PracticeMatch() {
  const { squad, allMatches, season } = useLeague();
  const { teams } = useClubs();
  const [homeSlug, setHomeSlug] = useState("");
  const [awaySlug, setAwaySlug] = useState("");
  const [kind, setKind] = useState<PracticeKind>("league");
  const [match, setMatch] = useState<Match | null>(null);
  const [round, setRound] = useState(0);
  const nextId = useRef(0);

  const home = teams.find((t) => t.slug === homeSlug)?.slug ?? teams.find((t) => t.slug !== awaySlug)?.slug ?? "";
  const away = teams.find((t) => t.slug === awaySlug && t.slug !== home)?.slug ?? teams.find((t) => t.slug !== home)?.slug ?? "";

  // Everything the referee does changes the page's copy of the match, never the database.
  const store = useMemo<MatchStore>(() => {
    const change = async (next: (current: Match) => Match) => {
      setMatch((current) => (current ? next(current) : current));
      return { error: null };
    };
    const id = () => `practice-${nextId.current++}`;
    return {
      update: (patch) => change((m) => patchPractice(m, patch)),
      addGoal: (goal) => { const key = id(); return change((m) => addPracticeGoal(m, goal, key, new Date())); },
      addCard: (card) => { const key = id(); return change((m) => addPracticeCard(m, card, key, new Date())); },
      addPenaltyEvent: (event) => { const key = id(); return change((m) => addPracticePenalty(m, event, key, new Date())); },
      addSave: (save) => { const key = id(); return change((m) => addPracticeSave(m, save, key, new Date())); },
      removeSave: (save) => change((m) => removePracticeSave(m, save)),
      removeGoal: (goal) => change((m) => removePractice(m, goal)),
      removeEvent: (_table, event) => change((m) => removePractice(m, event)),
      markPlayed: (players) => change((m) => markPracticePlayed(m, players)),
    };
  }, []);

  if (season < SQUAD_RULES_FROM_SEASON) {
    return <Card title="Practice match"><p className="px-4 py-10 text-center text-sm text-muted-foreground">Choose Season {SQUAD_RULES_FROM_SEASON} or later above to play a practice match.</p></Card>;
  }

  const begin = () => {
    const side = (slug: string) => ({ slug, lineup: bestLineup(squad(slug), allMatches, slug, season) });
    setMatch(createPracticeMatch(side(home), side(away), kind, season, new Date()));
    setRound((n) => n + 1);
  };
  const running = match?.status === "live" && !!match.periodStartedAt;

  return (
    <div className="space-y-5">
      <Card title="Practice match">
        <div className="space-y-4 px-4 py-4">
          <p className="text-sm text-muted-foreground"><strong className="text-foreground">Nothing here is saved.</strong> Use the same referee buttons as a real match and see what visitors see. No results, goals or cards are added to the league, and leaving this tab ends the practice.</p>
          {!match ? (
            <>
              <div className="grid gap-3 sm:grid-cols-3">
                <label className="text-xs font-semibold text-muted-foreground">Home club
                  <select className={`${selectClass} mt-1 text-foreground`} value={home} onChange={(e) => { if (e.target.value === away) setAwaySlug(home); setHomeSlug(e.target.value); }}>{teams.map((t) => <option key={t.slug} value={t.slug}>{t.name}</option>)}</select>
                </label>
                <label className="text-xs font-semibold text-muted-foreground">Away club
                  <select className={`${selectClass} mt-1 text-foreground`} value={away} onChange={(e) => { if (e.target.value === home) setHomeSlug(away); setAwaySlug(e.target.value); }}>{teams.map((t) => <option key={t.slug} value={t.slug}>{t.name}</option>)}</select>
                </label>
                <label className="text-xs font-semibold text-muted-foreground">Type of match
                  <select className={`${selectClass} mt-1 text-foreground`} value={kind} onChange={(e) => setKind(e.target.value as PracticeKind)}>
                    <option value="league">League match</option>
                    <option value="final">Final (extra time and penalties)</option>
                  </select>
                </label>
              </div>
              <Button type="button" onClick={begin} disabled={!home || !away}>Set up practice match</Button>
            </>
          ) : (
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" disabled={!running} onClick={() => setMatch((m) => m && skipMinutes(m, 1))}>Skip 1 minute</Button>
              <Button type="button" variant="outline" disabled={!running} onClick={() => setMatch((m) => m && skipMinutes(m, 5))}>Skip 5 minutes</Button>
              <Button type="button" variant="outline" onClick={begin}>Start again</Button>
              <Button type="button" variant="outline" onClick={() => setMatch(null)}>Change clubs</Button>
            </div>
          )}
        </div>
      </Card>
      {match && (
        <div key={round} className="grid items-start gap-5 lg:grid-cols-2">
          <section className="space-y-3">
            <h2 className="text-sm font-bold">Referee controls</h2>
            <AdminLiveMatch match={match} refresh={async () => {}} store={store} />
          </section>
          <section className="min-w-0 space-y-3">
            <h2 className="text-sm font-bold">What visitors see</h2>
            <MatchView match={match} allMatches={[match]} />
          </section>
        </div>
      )}
    </div>
  );
}
