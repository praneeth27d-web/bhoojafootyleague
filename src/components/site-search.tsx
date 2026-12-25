import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Search } from "lucide-react";
import { TeamCrest } from "@/components/team-badge";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useClubs } from "@/lib/club-data";
import { useLeague, useLeagueRaw } from "@/lib/league-data";
import { searchByName } from "@/lib/site-search";
import { cn } from "@/lib/utils";

const MAX_PLAYERS = 20;

function SearchPanel({ onClose }: { onClose: () => void }) {
  const [typed, setTyped] = useState("");
  const navigate = useNavigate();
  const { teams, allClubs, teamName } = useClubs();
  const { getPlayer, season } = useLeague();
  const { players: everyone } = useLeagueRaw();
  const blank = typed.trim() === "";
  // Before anything is typed, the season's clubs are a quick way in.
  const clubs = blank ? teams : searchByName(allClubs, typed, (club) => [club.name, club.short]);
  const players = searchByName(everyone, typed, (player) => [player.name]).slice(0, MAX_PLAYERS);

  return (
    <Command shouldFilter={false} className="bg-surface">
      <CommandInput autoFocus value={typed} onValueChange={setTyped} placeholder="Search players and clubs" className="h-12 pr-8 text-base" />
      <CommandList className="max-h-[min(60vh,26rem)]">
        <CommandEmpty>No player or club called "{typed.trim()}".</CommandEmpty>
        {clubs.length > 0 && <CommandGroup heading="Clubs">
          {clubs.map((club) => (
            <CommandItem key={club.slug} value={`club-${club.slug}`} onSelect={() => { onClose(); void navigate({ to: "/teams/$teamSlug/table", params: { teamSlug: club.slug } }); }} className="cursor-pointer gap-3 py-2.5">
              <TeamCrest slug={club.slug} link={false} className="size-6" />
              <span className="min-w-0 truncate font-semibold">{club.name}</span>
            </CommandItem>
          ))}
        </CommandGroup>}
        {players.length > 0 && <CommandGroup heading="Players">
          {players.map((player) => {
            const current = getPlayer(player.slug);
            return (
              <CommandItem key={player.id} value={`player-${player.id}`} onSelect={() => { onClose(); void navigate({ to: "/players/$playerSlug", params: { playerSlug: player.slug } }); }} className="cursor-pointer gap-3 py-2.5">
                {current?.inSquad ? <TeamCrest slug={current.teamSlug} link={false} className="size-6" /> : <span aria-hidden="true" className="size-6 shrink-0 rounded-full border border-dashed border-border" />}
                <span className="min-w-0 flex-1 truncate font-semibold">{player.name}</span>
                <span className="shrink-0 text-xs text-muted-foreground">{!current ? `Not in Season ${season}` : current.inSquad ? teamName(current.teamSlug) : "No club"}</span>
              </CommandItem>
            );
          })}
        </CommandGroup>}
      </CommandList>
    </Command>
  );
}

/** The search bar in the menu and phone header. Opens a box that finds any player or club. */
export function SiteSearch({ className }: { className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={cn("flex h-9 min-w-0 items-center gap-2 rounded-md border border-border bg-surface-muted px-3 text-sm text-muted-foreground transition-colors hover:border-primary/60 hover:text-foreground", className)}>
        <Search className="size-4 shrink-0" aria-hidden="true" />
        <span className="truncate">Search</span>
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="top-4 max-w-[calc(100vw-2rem)] translate-y-0 gap-0 overflow-hidden rounded-lg p-0 sm:top-[12vh] sm:max-w-lg">
          <DialogTitle className="sr-only">Search</DialogTitle>
          <DialogDescription className="sr-only">Find any player or club in the league.</DialogDescription>
          <SearchPanel onClose={() => setOpen(false)} />
        </DialogContent>
      </Dialog>
    </>
  );
}
