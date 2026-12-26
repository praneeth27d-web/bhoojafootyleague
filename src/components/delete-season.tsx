import { useState } from "react";
import { adminDb } from "@/lib/admin-db";
import { supabase } from "@/integrations/supabase/client";
import { describeSeasonContents, seasonAfterDelete } from "@/lib/season-delete";
import { useSeasons } from "@/lib/seasons";

const countOnly = { count: "exact", head: true } as const;

/** Counts everything saved under a season. Throws if any count fails, so a failed check never looks like an empty season. */
async function readSeasonContents(season: number) {
  const results = await Promise.all([
    supabase.from("matches").select("id", countOnly).eq("season", season),
    supabase.from("transfers").select("id", countOnly).eq("season", season),
    supabase.from("season_rosters").select("id", countOnly).eq("season", season),
    supabase.from("club_fund_grants").select("id", countOnly).eq("season", season),
    supabase.from("season_award_picks").select("id", countOnly).eq("season", season),
    supabase.from("players").select("id", countOnly).eq("introduced_season", season),
    supabase.from("clubs").select("slug", countOnly).eq("first_season", season),
  ]);
  const counts = results.map(({ count, error }) => {
    if (error || count === null)
      throw new Error(
        "Could not check what is saved in this season, so nothing was deleted. Try again.",
      );
    return count;
  });
  const [matches, transfers, squadPlayers, fundGrants, awardPicks, newPlayers, newClubs] =
    counts as [number, number, number, number, number, number, number];
  return { matches, transfers, squadPlayers, fundGrants, awardPicks, newPlayers, newClubs };
}

/** Deletes the season being edited, but only when nothing is saved in it. */
export function DeleteSeason({
  season,
  onDeleted,
}: {
  season: number;
  onDeleted: (nextSeason: number) => Promise<void>;
}) {
  const { numbers } = useSeasons();
  const [deleting, setDeleting] = useState(false);
  const [message, setMessage] = useState<{ season: number; text: string; ok: boolean } | null>(
    null,
  );

  async function deleteSeason() {
    if (deleting) return;
    setMessage(null);
    const next = seasonAfterDelete(numbers, season);
    if (next === null) {
      setMessage({ season, text: "This is the only season, so it can't be deleted.", ok: false });
      return;
    }
    setDeleting(true);
    try {
      const saved = describeSeasonContents(await readSeasonContents(season));
      if (saved.length > 0) {
        setMessage({
          season,
          text: `Season ${season} can't be deleted because it still has ${saved.join(", ")}.`,
          ok: false,
        });
        return;
      }
      if (
        !window.confirm(`Season ${season} is empty. Delete it?`)
      )
        return;
      const { data, error } = await adminDb
        .from("seasons")
        .delete()
        .eq("number", season)
        .select("id");
      if (error) throw new Error(error.message);
      if (!data || data.length === 0)
        throw new Error("Nothing was deleted. Check that you are signed in as the league admin.");
      await onDeleted(next);
      setMessage({
        season: next,
        text: `Season ${season} deleted. You are now editing Season ${next}.`,
        ok: true,
      });
    } catch (err) {
      setMessage({
        season,
        text: err instanceof Error ? err.message : "Could not delete this season.",
        ok: false,
      });
    } finally {
      setDeleting(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={deleteSeason}
        disabled={deleting}
        className="rounded-md border border-destructive/40 px-3 py-2 text-sm font-bold text-destructive transition-colors hover:bg-destructive/10 disabled:opacity-60"
      >
        {deleting ? "Checking…" : `Delete Season ${season}`}
      </button>
      {message && message.season === season && (
        <p
          role="status"
          className={`w-full text-sm font-semibold ${message.ok ? "text-primary" : "text-destructive"}`}
        >
          {message.text}
        </p>
      )}
    </>
  );
}
