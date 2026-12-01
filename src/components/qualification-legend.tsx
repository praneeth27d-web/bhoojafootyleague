import { useSeason } from "@/components/season-context";

export function QualificationLegend() {
  const { season } = useSeason();
  return <div className="mt-4 flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
    {Number(season) >= 3 ? <>
      <span className="inline-flex items-center gap-2"><span className="block h-4 w-1 rounded-r-sm bg-pos-top" />Top 4 — Playoffs</span>
      <span className="inline-flex items-center gap-2"><span className="block h-4 w-1 rounded-r-sm bg-pos-low" />Last 2 — Eliminated</span>
    </> : <>
      <span className="inline-flex items-center gap-2"><span className="block h-4 w-1 rounded-r-sm bg-pos-top" />Green — Qualified</span>
      <span className="inline-flex items-center gap-2"><span className="block h-4 w-1 rounded-r-sm bg-pos-mid" />Orange — Playoffs</span>
      <span className="inline-flex items-center gap-2"><span className="block h-4 w-1 rounded-r-sm bg-pos-low" />Red — Disqualified</span>
    </>}
  </div>;
}