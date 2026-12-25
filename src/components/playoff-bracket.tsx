import { Link } from "@tanstack/react-router";
import { Card } from "@/components/app-shell";
import { LiveBadge } from "@/components/live-match";
import { ClubLink } from "@/components/profile-links";
import { TeamCrest, useTeamName } from "@/components/team-badge";
import { buildBracket, type BracketSide, type BracketTie } from "@/lib/bracket";
import { formatKickoff } from "@/lib/league";
import { useLeague } from "@/lib/league-data";
import { topSeedSkipsSemiFinal } from "@/lib/squad-membership";
import { cn } from "@/lib/utils";

const honours = {
  Champion: "bg-[#D4AF37] text-black",
  Silver: "bg-[#A8A9AD] text-black",
  Bronze: "bg-[#CD7F32] text-black",
  "4th": "bg-muted text-muted-foreground",
} as const;
type Honour = keyof typeof honours;

function ClubName({ slug }: { slug: string }) {
  return <>{useTeamName(slug)}</>;
}

function SideRow({ side, tie, honour }: { side: BracketSide; tie: BracketTie; honour: Honour | null }) {
  const won = !!side.slug && tie.winner === side.slug;
  const lost = !!side.slug && !!tie.winner && !won;
  return (
    <div className={cn("flex min-h-11 items-center gap-2 border-l-4 px-3 py-2 text-sm", won ? "border-pos-top font-bold" : "border-transparent", lost && "opacity-55")}>
      {side.slug ? <TeamCrest slug={side.slug} className="size-6" /> : <span aria-hidden="true" className="size-6 shrink-0 rounded-full border border-dashed border-border" />}
      <span className={cn("min-w-0 flex-1 truncate", !side.slug && "text-muted-foreground")}>
        {side.slug ? <ClubName slug={side.slug} /> : side.label}
        {side.slug && side.seed && <span className="num ml-1.5 text-xs font-normal text-muted-foreground">({side.seed})</span>}
      </span>
      {honour && <span className={cn("shrink-0 rounded px-1.5 py-0.5 text-[10px] font-black", honours[honour])}>{honour}</span>}
      {tie.legs.length > 1 && side.legs.map((goals, index) => <span key={index} className="num w-4 text-center text-xs text-muted-foreground">{goals ?? "–"}</span>)}
      {side.total !== null && <span className="num min-w-5 text-right font-bold">{side.total}{side.pens !== null && <span className="ml-1 text-xs font-semibold text-muted-foreground">({side.pens})</span>}</span>}
    </div>
  );
}

function TieBox({ tie, awards }: { tie: BracketTie; awards?: [Honour, Honour] }) {
  const pens = tie.sides.some((s) => s.pens !== null);
  const next = tie.legs.find((m) => m.status === "upcoming");
  const note = tie.legs.some((m) => m.status === "live") ? null
    : next ? `${tie.legs.length > 1 ? `Leg ${tie.legs.indexOf(next) + 1} · ` : ""}${formatKickoff(next.date)} IST${next.venue ? ` · ${next.venue}` : ""}`
    : tie.legs.length === 0 ? "Not scheduled yet"
    : [tie.legs.length > 1 ? "Leg 1, leg 2, total" : null, pens ? "Penalties in brackets" : null].filter(Boolean).join(" · ") || "Full time";
  const honourFor = (side: BracketSide): Honour | null => (awards && tie.winner && side.slug ? (side.slug === tie.winner ? awards[0] : awards[1]) : null);
  const box = (
    <>
      <div className="flex items-center justify-between gap-2 border-b border-border px-3 py-2">
        <span className="text-xs font-bold uppercase tracking-wide text-muted-foreground">{tie.title}</span>
        {tie.legs.some((m) => m.status === "live") && <LiveBadge />}
      </div>
      <div className="divide-y divide-border">{tie.sides.map((side, index) => <SideRow key={index} side={side} tie={tie} honour={honourFor(side)} />)}</div>
      {note && <p className="border-t border-border px-3 py-1.5 text-[11px] text-muted-foreground">{note}</p>}
    </>
  );
  const shape = "block w-full overflow-hidden rounded-md border border-border bg-surface-muted text-left";
  return tie.open
    ? <Link to="/matches/$matchId" params={{ matchId: tie.open.id }} className={cn(shape, "transition-colors hover:border-primary/60")}>{box}</Link>
    : <div className={shape}>{box}</div>;
}

/** The league winner's place when it goes straight to the Final. */
function ByeBox({ slug }: { slug: string }) {
  return (
    <div className="overflow-hidden rounded-md border border-border bg-surface-muted">
      <p className="border-b border-border px-3 py-2 text-xs font-bold uppercase tracking-wide text-muted-foreground">League winner</p>
      <div className="flex min-h-11 items-center gap-2 border-l-4 border-pos-top px-3 py-2 text-sm font-bold">
        <TeamCrest slug={slug} className="size-6" />
        <span className="min-w-0 flex-1 truncate"><ClubLink slug={slug}><ClubName slug={slug} /></ClubLink><span className="num ml-1.5 text-xs font-normal text-muted-foreground">(1)</span></span>
      </div>
      <p className="border-t border-border px-3 py-1.5 text-[11px] text-muted-foreground">Straight to the Final</p>
    </div>
  );
}

/** 3rd place without a match: the club that lost the only semi-final. */
function ThirdBox({ slug }: { slug: string }) {
  return (
    <div className="overflow-hidden rounded-md border border-border bg-surface-muted">
      <p className="border-b border-border px-3 py-2 text-xs font-bold uppercase tracking-wide text-muted-foreground">3rd place</p>
      <div className="flex min-h-11 items-center gap-2 px-3 py-2 text-sm font-bold">
        <TeamCrest slug={slug} className="size-6" />
        <span className="min-w-0 flex-1 truncate"><ClubLink slug={slug}><ClubName slug={slug} /></ClubLink></span>
        <span className={cn("shrink-0 rounded px-1.5 py-0.5 text-[10px] font-black", honours.Bronze)}>Bronze</span>
      </div>
    </div>
  );
}

/** Semi-finals, Final and 3rd place for the season being viewed. Scrolls sideways on small screens. */
export function PlayoffBracket() {
  const { matches, knockouts, standings, season } = useLeague();
  const leagueDone = matches.length > 0 && matches.every((m) => m.status === "completed");
  // Positions only mean something once the league is over, or once the semi-finals have been drawn.
  const seeded = leagueDone || knockouts.length > 0;
  const { semis, final, third } = buildBracket(knockouts, seeded ? standings.map((row) => row.team.slug) : []);
  const winner = topSeedSkipsSemiFinal(season) ? standings[0]?.team.slug : undefined;
  const semi = { ...semis[1], title: "Semi-final" };
  return (
    <Card title="Playoff bracket">
      <div className="overflow-x-auto px-4 py-4">
        <div className="grid min-w-[640px] grid-cols-[minmax(0,1fr)_2.5rem_minmax(0,1fr)]">
          <div className="flex flex-col justify-around gap-6">{winner ? <><ByeBox slug={winner} /><TieBox tie={semi} /></> : semis.map((tie) => <TieBox key={tie.id} tie={tie} />)}</div>
          <div aria-hidden="true" className="relative">
            <span className="absolute left-0 top-1/4 h-1/2 w-1/2 rounded-r-md border-y-2 border-r-2 border-border" />
            <span className="absolute left-1/2 top-1/2 w-1/2 border-t-2 border-border" />
          </div>
          <div className="flex flex-col justify-center"><TieBox tie={final} awards={["Champion", "Silver"]} /></div>
          <div className="col-start-3 mt-6">{winner ? semi.loser && <ThirdBox slug={semi.loser} /> : <TieBox tie={third} awards={["Bronze", "4th"]} />}</div>
        </div>
      </div>
      {!seeded && <p className="border-t border-border px-4 py-3 text-xs text-muted-foreground">The top four in the league table reach the semi-finals.</p>}
    </Card>
  );
}
