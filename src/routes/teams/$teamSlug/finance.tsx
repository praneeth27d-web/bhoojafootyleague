import { createFileRoute, useParams } from "@tanstack/react-router";
import { Card } from "@/components/app-shell";
import { TeamCrest } from "@/components/team-badge";
import { ClubLink } from "@/components/profile-links";
import { useClubs } from "@/lib/club-data";
import { buildLedger, formatCr } from "@/lib/finance";
import { useFinance } from "@/lib/finance-data";
import { teamName } from "@/lib/league";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/teams/$teamSlug/finance")({
  head: ({ params }) => ({ meta: [
    { title: `${teamName(params.teamSlug)} Finance — Bhooja Football League` },
    { name: "description", content: `Club balance and statement for ${teamName(params.teamSlug)}.` },
    { property: "og:title", content: `${teamName(params.teamSlug)} Finance — Bhooja Football League` },
    { property: "og:description", content: `Club balance and statement for ${teamName(params.teamSlug)}.` },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: TeamFinance,
});

function TeamFinance() {
  const { teamSlug } = useParams({ from: "/teams/$teamSlug" });
  const { data, isLoading, error } = useFinance();
  const { teamName: clubName } = useClubs("all");
  const rows = data ? buildLedger(teamSlug, data.transfers, data.grants) : [];
  const balance = rows.at(-1)?.balance ?? 0;

  return (
    <div className="space-y-5">
        <div className="border-b border-border py-6">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Money left</p>
          <p className={cn("mt-1 text-4xl font-bold tabular-nums", balance < 0 && "text-destructive")}>{isLoading ? "…" : error ? "—" : formatCr(balance)}</p>
          {error && <p role="alert" className="mt-2 text-sm text-destructive">Unable to load Finance. Please try again.</p>}
        </div>
      <Card title="Statement">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[430px] text-sm">
              <thead className="text-left text-xs uppercase tracking-wider text-muted-foreground">
                <tr className="border-b border-border">
                  <th className="px-4 py-2 font-semibold">Details</th>
                  <th className="px-4 py-2 text-right font-semibold">Expenses</th>
                  <th className="px-4 py-2 text-right font-semibold">Income</th>
                  <th className="px-4 py-2 text-right font-semibold">Balance</th>
                </tr>
              </thead>
              <tbody>
                {rows.length === 0 && <tr><td colSpan={4} className="py-10 text-center text-sm text-muted-foreground">{isLoading ? "Loading…" : error ? "Statement unavailable." : "No money in or out yet."}</td></tr>}
                {[...rows].reverse().map((r) => (
                  <tr key={r.id} className="border-b border-border last:border-0">
                    <td className="px-4 py-2.5">
                      <div className="flex min-w-0 items-center gap-2">
                        {r.counterparty && <TeamCrest slug={r.counterparty} className="size-5" />}
                        <div className="min-w-0">
                          <p className="truncate font-semibold">{r.counterparty ? <ClubLink slug={r.counterparty}>{clubName(r.counterparty)}</ClubLink> : r.label}</p>
                          <p className="text-xs text-muted-foreground">{r.date}{r.counterparty ? ` · ${r.label === "swap" ? "Swap fee" : r.label === "loan" ? "Loan fee" : "Transfer fee"}` : ""}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums text-destructive">{r.expense ? formatCr(r.expense) : ""}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums text-primary">{r.income ? formatCr(r.income) : ""}</td>
                    <td className="px-4 py-2.5 text-right font-semibold tabular-nums">{formatCr(r.balance)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
      </Card>
    </div>
  );
}
