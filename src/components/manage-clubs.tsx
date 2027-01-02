import { useEffect, useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Card } from "@/components/app-shell";
import { NewClub } from "@/components/new-club";
import { TeamCrest } from "@/components/team-badge";
import { Button } from "@/components/ui/button";
import { adminDb, useAdminHistory } from "@/lib/admin-db";
import { clubsQueryKey, useClubs } from "@/lib/club-data";
import { normalizeClubCrest } from "@/lib/club-crest";
import { validateNewClub, type Club } from "@/lib/clubs";
import { supabase } from "@/integrations/supabase/client";

const inputClass = "mt-1 w-full rounded-md border border-border bg-surface px-3 py-2 text-sm text-foreground outline-none focus:border-primary";

export function ManageClubs({ season, allowed, refresh }: { season: number; allowed: boolean; refresh: () => Promise<void> }) {
  const { teams, loading, error } = useClubs(season);
  const { version } = useAdminHistory();
  const [slug, setSlug] = useState("");
  const club = teams.find((c) => c.slug === slug) ?? teams[0];
  return <section aria-label="Manage clubs" className="space-y-4">
    <NewClub season={season} allowed={allowed} refresh={refresh} />
    <Card title="Manage clubs">
      <div className="space-y-4 px-4 py-4">
        <p className="text-sm text-muted-foreground">Changes apply from Season {season} onwards, until a later saved rebrand. Earlier seasons and club links stay unchanged.</p>
        {season < 3 ? <p className="text-sm text-muted-foreground">Club branding can only be edited from Season 3 onwards.</p>
          : loading ? <p role="status">Loading clubs…</p>
          : error ? <p role="alert" className="text-sm text-destructive">Could not load clubs. Reload and try again.</p>
          : <>
            <label className="block text-xs font-semibold text-muted-foreground">Club to edit<select className={inputClass} value={club?.slug ?? ""} onChange={(e) => setSlug(e.target.value)}>{teams.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}</select></label>
            {club && <ClubEditor key={`${club.slug}-${season}-${version}-${club.name}-${club.short}-${club.crestPath}`} club={club} season={season} allowed={allowed} refresh={refresh} />}
          </>}
      </div>
    </Card>
  </section>;
}

function ClubEditor({ club, season, allowed, refresh }: { club: Club; season: number; allowed: boolean; refresh: () => Promise<void> }) {
  const queryClient = useQueryClient();
  const [name, setName] = useState(club.name);
  const [short, setShort] = useState(club.short);
  const [crest, setCrest] = useState<Blob | null>(null);
  const [preview, setPreview] = useState("");
  const [preparing, setPreparing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!crest) { setPreview(""); return; }
    const url = URL.createObjectURL(crest); setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [crest]);

  async function chooseCrest(file?: File) {
    setError(""); setCrest(null);
    if (!file) return;
    setPreparing(true);
    try { setCrest(await normalizeClubCrest(file)); }
    catch (err) { setError(err instanceof Error ? err.message : "Unable to prepare this crest."); }
    finally { setPreparing(false); }
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    if (saving || preparing || !allowed) return;
    setError("");
    const validation = validateNewClub(name, short, season);
    if (validation) { setError(validation); return; }
    if (!window.confirm(`Save ${name.trim()} (${short.trim().toUpperCase()}) from Season ${season} onwards? Earlier seasons will not change.`)) return;
    setSaving(true);
    let uploaded: string | null = null;
    try {
      let path = club.crestPath;
      if (crest) {
        path = `${club.slug}/${crypto.randomUUID()}.png`;
        const upload = await supabase.storage.from("club-crests").upload(path, crest, { contentType: "image/png", upsert: false });
        if (upload.error) throw new Error(upload.error.message);
        uploaded = path;
      }
      const result = await adminDb.from("club_season_profiles").upsert({ club_slug: club.slug, season, name: name.trim(), short: short.trim().toUpperCase(), crest_path: path }, { onConflict: "club_slug,season" }).select();
      if (result.error) throw new Error(result.error.message);
      if (!result.data?.length) throw new Error("Nothing was saved. Check that you are signed in as the league admin.");
      uploaded = null; // Keep saved artwork so Undo and Redo can restore it.
      await queryClient.invalidateQueries({ queryKey: clubsQueryKey, refetchType: "all" });
      await refresh();
    } catch (err) {
      if (uploaded) await supabase.storage.from("club-crests").remove([uploaded]);
      setError(err instanceof Error ? err.message : "Unable to save this club.");
    } finally { setSaving(false); }
  }

  return <form onSubmit={save} className="space-y-4">
    <fieldset disabled={!allowed || saving || preparing} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="text-xs font-semibold text-muted-foreground">Club name<input required maxLength={60} className={inputClass} value={name} onChange={(e) => setName(e.target.value)} /></label>
        <label className="text-xs font-semibold text-muted-foreground">Abbreviation<input required minLength={2} maxLength={5} className={inputClass} value={short} onChange={(e) => setShort(e.target.value.toUpperCase())} /></label>
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <div className="flex size-16 shrink-0 items-center justify-center rounded-md border border-border bg-surface-muted">{preview ? <img src={preview} alt="Club crest preview" width={48} height={48} className="size-12 object-contain" /> : <TeamCrest slug={club.slug} link={false} className="size-12" />}</div>
        <label className="min-w-0 flex-1 text-xs font-semibold text-muted-foreground">Club crest · PNG or WebP<input type="file" accept="image/png,image/webp" className="mt-2 block w-full text-xs" onChange={(e) => void chooseCrest(e.target.files?.[0])} /><span className="mt-1 block font-normal">Leave blank to keep the current crest.</span></label>
      </div>
    </fieldset>
    <Button type="submit" disabled={!allowed || saving || preparing}>{saving ? "Saving…" : preparing ? "Preparing crest…" : "Save club"}</Button>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
  </form>;
}