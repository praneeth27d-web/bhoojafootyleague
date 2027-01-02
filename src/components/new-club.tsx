import { useEffect, useState, type FormEvent } from "react";
import { Plus, ShieldPlus, Upload } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/app-shell";
import { supabase } from "@/integrations/supabase/client";
import { clubsQueryKey, useClubs } from "@/lib/club-data";
import { normalizeClubCrest } from "@/lib/club-crest";
import { validateNewClub } from "@/lib/clubs";
import { slugify } from "@/lib/league";
import { adminDb } from "@/lib/admin-db";

const inputClass = "mt-1 w-full rounded-md border border-border bg-surface px-3 py-2 text-sm text-foreground outline-none focus:border-primary";

export function NewClub({ season, allowed, refresh }: { season: number; allowed: boolean; refresh: () => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [short, setShort] = useState("");
  const [crest, setCrest] = useState<Blob | null>(null);
  const [preview, setPreview] = useState("");
  const [saving, setSaving] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const { allClubs } = useClubs();
  const queryClient = useQueryClient();
  useEffect(() => {
    if (!crest) { setPreview(""); return; }
    const url = URL.createObjectURL(crest); setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [crest]);

  async function chooseCrest(file?: File) {
    setCrest(null); setError("");
    if (!file) return;
    setPreparing(true);
    try { setCrest(await normalizeClubCrest(file)); }
    catch (err) { setError(err instanceof Error ? err.message : "Unable to read this crest."); }
    finally { setPreparing(false); }
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    if (saving || preparing || !allowed) return;
    setError(""); setSuccess("");
    const validation = validateNewClub(name, short, season);
    if (validation) { setError(validation); return; }
    const slug = slugify(name);
    if (!slug) { setError("Enter a club name containing letters or numbers."); return; }
    if (allClubs.some((club) => club.slug === slug || club.name.toLowerCase() === name.trim().toLowerCase())) { setError("This club already exists."); return; }
    if (!crest) { setError("Choose a club crest."); return; }
    setSaving(true);
    const path = `${slug}/${crypto.randomUUID()}.png`;
    let uploaded = false;
    try {
      const upload = await supabase.storage.from("club-crests").upload(path, crest, { contentType: "image/png", upsert: false });
      if (upload.error) throw upload.error;
      uploaded = true;
      const result = await adminDb.from("clubs").insert({ slug, name: name.trim(), short: short.trim().toUpperCase(), first_season: season, crest_path: path });
      if (result.error) throw result.error;
      uploaded = false;
      await queryClient.invalidateQueries({ queryKey: clubsQueryKey, refetchType: "all" });
      await refresh();
      setSuccess(`${name.trim()} added from Season ${season} onwards.`);
      setName(""); setShort(""); setCrest(null); setOpen(false);
    } catch (err) {
      if (uploaded) await supabase.storage.from("club-crests").remove([path]);
      setError(err instanceof Error ? err.message : (err && typeof err === "object" && "message" in err ? String(err.message) : "Unable to add this club."));
    } finally { setSaving(false); }
  }

  return <section className="mb-5">
    <div className="flex flex-wrap items-center gap-3">
      <Button type="button" variant="outline" onClick={() => setOpen(!open)} disabled={!allowed || season < 3 || saving}><ShieldPlus />New club</Button>
      {season < 3 && <p className="text-xs text-muted-foreground">New clubs can join from Season 3 onwards.</p>}
    </div>
    {success && <p role="status" className="mt-3 text-sm font-semibold text-primary">{success}</p>}
    {open && season >= 3 && <Card title={`New club · Season ${season}`} className="mt-3">
      <form onSubmit={save} className="space-y-4 px-4 py-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-xs font-semibold text-muted-foreground">Club name<input required maxLength={60} className={inputClass} value={name} onChange={(e) => setName(e.target.value)} /></label>
          <label className="text-xs font-semibold text-muted-foreground">Abbreviation<input required minLength={2} maxLength={5} className={inputClass} value={short} onChange={(e) => setShort(e.target.value.toUpperCase())} /></label>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex size-16 shrink-0 items-center justify-center rounded-md border border-border bg-surface-muted">
            {preview ? <img src={preview} alt="New club crest preview" className="size-12 object-contain" /> : <Upload className="size-6 text-muted-foreground" />}
          </div>
          <label className="min-w-0 flex-1 text-xs font-semibold text-muted-foreground">Club crest · transparent PNG or WebP<input type="file" accept="image/png,image/webp" disabled={saving || preparing} className="mt-2 block w-full text-xs text-muted-foreground file:mr-3 file:rounded-md file:border file:border-border file:bg-surface file:px-3 file:py-2 file:text-foreground" onChange={(e) => void chooseCrest(e.target.files?.[0])} /></label>
        </div>
        <Button type="submit" disabled={saving || preparing || !crest}><Plus />{saving ? "Adding…" : preparing ? "Preparing crest…" : "Add club"}</Button>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      </form>
    </Card>}
  </section>;
}