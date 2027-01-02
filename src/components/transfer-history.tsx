import { Link } from "@tanstack/react-router";
import { Card } from "@/components/app-shell";
import { ClubLink } from "@/components/profile-links";
import { TeamCrest } from "@/components/team-badge";
import { useClubs } from "@/lib/club-data";
import { formatShortDate } from "@/lib/league";
import { useLeagueRaw } from "@/lib/league-data";
import { moveLabel, transferHistory, type HistoryStep } from "@/lib/transfer-history";

/** Every club a player has been at, newest move first and their first club at the bottom. */
export function TransferHistory({ playerId }: { playerId: string }) {
  const { transfers, rosters, players } = useLeagueRaw();
  const { nameAt } = useClubs("all");
  const { start, steps } = transferHistory(playerId, transfers, rosters ?? []);
  if (!start && steps.length === 0) return null;

  const people = (step: HistoryStep) => step.otherWay.flatMap((id) => players.find((p) => p.id === id) ?? []).map((p, i) => (
    <span key={p.id}>{i > 0 && ", "}<Link to="/players/$playerSlug" params={{ playerSlug: p.slug }} search={{ tab: "career" }} className="font-semibold text-foreground hover:text-primary">{p.name}</Link></span>
  ));

  return (
    <Card title="Transfer history">
      <ol className="divide-y divide-border">
        {[...steps].reverse().map((step) => (
          <li key={step.key} className="flex items-center gap-3 px-4 py-3.5">
            <ClubLink slug={step.to}><TeamCrest slug={step.to} season={step.season} className="size-8" /></ClubLink>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold"><ClubLink slug={step.to}>{nameAt(step.to, step.season)}</ClubLink></p>
              {step.from && <p className="text-xs text-muted-foreground">from <ClubLink slug={step.from}>{nameAt(step.from, step.season)}</ClubLink></p>}
              {step.otherWay.length > 0 && <p className="text-xs text-muted-foreground">{step.kind === "transfer" ? "with " : "for "}{people(step)}{step.kind === "transfer" && " going the other way"}</p>}
              {step.kind === "swap" && !!step.fee && step.payer && <p className="text-xs text-muted-foreground">{nameAt(step.payer, step.season)} also paid ₹{step.fee}cr</p>}
              <p className="mt-0.5 text-xs text-muted-foreground">Season {step.season}{step.date && ` · ${formatShortDate(step.date)}`}</p>
            </div>
            <span className="num shrink-0 text-right text-sm font-bold text-primary">{moveLabel(step)}</span>
          </li>
        ))}
        {start && (
          <li className="flex items-center gap-3 px-4 py-3.5">
            <ClubLink slug={start.club}><TeamCrest slug={start.club} season={start.season} className="size-8" /></ClubLink>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold"><ClubLink slug={start.club}>{nameAt(start.club, start.season)}</ClubLink></p>
              <p className="mt-0.5 text-xs text-muted-foreground">Season {start.season}</p>
            </div>
            <span className="shrink-0 text-right text-sm font-semibold text-muted-foreground">First club</span>
          </li>
        )}
      </ol>
    </Card>
  );
}
