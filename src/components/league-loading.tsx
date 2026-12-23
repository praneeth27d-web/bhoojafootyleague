import { Skeleton } from "@/components/ui/skeleton";

/** Neutral placeholder shown until the seasons, clubs and league data have all loaded. */
export function LeagueLoading() {
  return (
    <div role="status" aria-label="Loading league data" className="card-surface overflow-hidden">
      <div className="border-b border-border px-4 py-3">
        <Skeleton className="h-4 w-32" />
      </div>
      <div className="divide-y divide-border" aria-hidden="true">
        {["w-2/3", "w-1/2", "w-3/5", "w-2/5", "w-1/2", "w-3/5"].map((width, index) => (
          <div key={index} className="flex items-center gap-4 px-4 py-4">
            <Skeleton className="size-7 shrink-0 rounded-full" />
            <Skeleton className={`h-4 ${width}`} />
          </div>
        ))}
      </div>
    </div>
  );
}
