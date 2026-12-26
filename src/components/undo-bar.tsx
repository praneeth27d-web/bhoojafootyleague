import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Redo2, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { adminHistory, useAdminHistory } from "@/lib/admin-db";
import { describeEntry } from "@/lib/admin-history";
import { useClubs } from "@/lib/club-data";
import { useLeagueRaw } from "@/lib/league-data";
import { cn } from "@/lib/utils";

/** Undo and Redo for everything saved in League Admin since the page was opened. */
export function UndoBar() {
  const { undo, redo, busy } = useAdminHistory();
  const queryClient = useQueryClient();
  const { players } = useLeagueRaw();
  const { teamName } = useClubs();
  const [message, setMessage] = useState<{ text: string; ok: boolean; at: number | undefined } | null>(null);
  const names = { player: (id: unknown) => players.find((p) => p.id === id)?.name ?? "a player", club: (slug: unknown) => teamName(String(slug)) };
  const [last, next] = [undo.at(-1), redo.at(-1)];

  async function go(direction: "undo" | "redo") {
    setMessage(null);
    const { entry, error } = await adminHistory[direction]();
    if (!entry) return;
    const text = describeEntry(entry, names);
    await queryClient.invalidateQueries({ refetchType: "all" });
    setMessage({ ok: !error, text: error ? `${text}: ${error}` : `${direction === "undo" ? "Undone" : "Redone"}: ${text}`, at: adminHistory.get().undo.at(-1)?.id });
  }

  // A message about undoing goes away once something new is saved.
  const shown = message && message.at === last?.id ? message : null;
  return (
    <div className="sticky top-16 z-10 -mx-1 mb-5 flex flex-wrap items-center gap-2 rounded-md border border-border bg-surface px-3 py-2">
      <Button type="button" size="sm" variant="outline" onClick={() => void go("undo")} disabled={busy || !last}><Undo2 />Undo</Button>
      <Button type="button" size="sm" variant="outline" onClick={() => void go("redo")} disabled={busy || !next}><Redo2 />Redo</Button>
      <p role="status" className={cn("min-w-0 flex-1 text-xs", shown ? (shown.ok ? "font-semibold text-primary" : "font-semibold text-destructive") : "truncate text-muted-foreground")}>
        {busy ? "Working…" : shown ? shown.text : last ? `Last: ${describeEntry(last, names)}` : "Nothing to undo yet"}
      </p>
    </div>
  );
}
