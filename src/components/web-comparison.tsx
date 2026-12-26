import { useMemo, useState } from "react";
import { Card } from "@/components/app-shell";
import { WebChart } from "@/components/player-web";
import { TeamCrest } from "@/components/team-badge";
import { WebRatingGuide } from "@/components/web-rating-guide";
import { Button } from "@/components/ui/button";
import type { Player } from "@/lib/league";
import { useLeague } from "@/lib/league-data";
import { playerWebs, WEB_GAMES, WEBS_FROM_SEASON, webShape, websToCompare, type Corner, type PlayerWeb } from "@/lib/player-web";
import { cn } from "@/lib/utils";

const ROLE = { keeper: "In goal", outfield: "Outfield" } as const;

/** Two to six players' webs on top of each other, with their ratings and every corner's score. */
export function WebComparison({ players }: { players: Player[] }) {
  const { players: everyone, matches, knockouts, season } = useLeague();
  const [main, setMain] = useState(players[0]?.id);
  const [roles, setRoles] = useState<Record<string, PlayerWeb["role"]>>({});
  const all = useMemo(() => players.map((p) => playerWebs(p.id, everyone, [...matches, ...knockouts])), [players, everyone, matches, knockouts]);
  if (season < WEBS_FROM_SEASON) return null;

  const webs = websToCompare(all, players.map((p) => roles[p.id]));
  const entries = players.map((player, i) => ({ player, web: webs[i] ?? null, both: (all[i]?.filter((w) => w.corners).length ?? 0) > 1 }));
  const drawn = entries.flatMap(({ player, web }) => (web?.corners ? [{ player, web, corners: web.corners }] : []));
  const shapes = [...new Set(drawn.map((d) => webShape(d.web)))];
  const best = drawn.length > 1 ? Math.max(...drawn.map((d) => d.web.rating ?? 0)) : null;
  // Every corner any of them has, in the order their webs show them.
  const rows = [...new Map(drawn.flatMap((d) => d.corners).map((c) => [c.key, c.label])).entries()];
  const cell = (corner: Corner | undefined, top: number | null) =>
    !corner ? <span className="text-muted-foreground">—</span>
    : corner.score === null ? <span className="text-xs text-muted-foreground">{corner.missing}</span>
    : <span className={cn("num font-bold", corner.score === top && "rounded-full border border-primary/30 bg-primary/15 px-2 py-0.5 text-primary")}>{corner.score}</span>;

  return (
    <Card title="Player webs" className="mt-5">
      <div role="group" aria-label="Choose a player to highlight" className="grid grid-cols-2 gap-2 px-4 py-4 sm:grid-cols-3">
        {entries.map(({ player, web, both }) => {
          const active = player.id === main;
          return (
            <div key={player.id} className="space-y-1.5">
              <button type="button" aria-pressed={active} disabled={!web?.corners} onClick={() => setMain(player.id)}
                className={cn("flex min-h-14 w-full items-center justify-between gap-2 rounded-md border px-3 py-2 text-left transition-colors", active && web?.corners ? "border-primary bg-primary/10" : "border-border hover:bg-accent disabled:hover:bg-transparent")}>
                <span className="flex min-w-0 items-center gap-2">
                  <TeamCrest slug={player.teamSlug} link={false} className="size-6" />
                  <span className="min-w-0"><span className="block truncate text-sm font-semibold">{player.name}</span><span className="block text-[11px] text-muted-foreground">{web?.corners ? "Web rating" : `Needs ${WEB_GAMES} games`}</span></span>
                </span>
                {web?.rating != null && <span className={cn("num text-xl font-black", web.rating === best && "text-primary")}>{web.rating}</span>}
              </button>
              {both && (
                <div role="group" aria-label={`${player.name}'s web`} className="flex gap-1">
                  {(["outfield", "keeper"] as const).map((role) => <Button key={role} type="button" size="sm" className="h-7 flex-1 px-2 text-xs" variant={web?.role === role ? "default" : "outline"} aria-pressed={web?.role === role} onClick={() => setRoles((r) => ({ ...r, [player.id]: role }))}>{ROLE[role]}</Button>)}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {drawn.length > 0 && (
        <div className={cn("divide-y divide-border border-t border-border", shapes.length > 1 && "sm:grid sm:grid-cols-2 sm:divide-y-0")}>
          {shapes.map((shape) => {
            const group = drawn.filter((d) => webShape(d.web) === shape);
            const lead = group.find((d) => d.player.id === main) ?? group[0]!;
            const others = group.filter((d) => d !== lead);
            return (
              <section key={shape} className="min-w-0 px-4 py-4">
                <p className="mb-2 flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs font-semibold">
                  <span className="flex items-center gap-1.5"><span aria-hidden="true" className="w-5 border-t-2 border-primary" />{lead.player.name}</span>
                  {others.length > 0 && <span className="flex items-center gap-1.5"><span aria-hidden="true" className={cn("w-5 border-t-2", others.length === 1 ? "border-dashed border-foreground" : "border-muted-foreground")} />{others.map((o) => o.player.name).join(", ")}</span>}
                </p>
                <WebChart corners={lead.corners} name={lead.player.name} against={others.map((o) => ({ name: o.player.name, corners: o.corners }))} />
              </section>
            );
          })}
        </div>
      )}

      {drawn.length > 1 && (
        <div className="overflow-x-auto border-t border-border">
          <table className="w-full text-sm">
            <caption className="sr-only">Web scores for each player</caption>
            <thead>
              <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
                <th scope="col" className="px-4 py-2 font-semibold">Corner</th>
                {drawn.map((d) => <th key={d.player.id} scope="col" className="px-3 py-2 text-right font-semibold">{d.player.name}</th>)}
              </tr>
            </thead>
            <tbody>
              {rows.map(([key, label]) => {
                const corners = drawn.map((d) => d.corners.find((c) => c.key === key));
                const scores = corners.flatMap((c) => (c?.score == null ? [] : [c.score]));
                // Nobody stands out when they are all level.
                const top = new Set(scores).size > 1 ? Math.max(...scores) : null;
                return (
                  <tr key={key} className="border-b border-border last:border-0">
                    <th scope="row" className="px-4 py-2.5 text-left font-normal text-muted-foreground">{label}</th>
                    {corners.map((c, i) => <td key={drawn[i]!.player.id} className="px-3 py-2.5 text-right">{cell(c, top)}</td>)}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {shapes.length > 1 && <p className="border-t border-border px-4 py-3 text-xs text-muted-foreground">These positions have different corners, so their webs are separate and their web ratings don't compare exactly.</p>}
      <WebRatingGuide roles={(["outfield", "keeper"] as const).filter((role) => drawn.length === 0 || drawn.some((d) => d.web.role === role))} />
    </Card>
  );
}
