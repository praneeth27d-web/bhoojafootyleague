import { ChevronDown } from "lucide-react";
import { WEB_GAMES, WEIGHTS, type CornerKey, type PlayerWeb } from "@/lib/player-web";

type Role = PlayerWeb["role"];
const TITLES: Record<Role, string> = { outfield: "Outfield players", keeper: "Goalkeepers" };

/** In order of weight. The percentages come from the formula itself, so they can't drift apart. */
const GUIDE: Record<Role, { key: CornerKey; label: string; text: string }[]> = {
  outfield: [
    { key: "goals", label: "Goals", text: "goals per game, compared with the best in the league." },
    { key: "assists", label: "Assists", text: "assists per game, compared with the best." },
    { key: "ga", label: "G/A", text: "goals and assists together per game, compared with the best." },
    { key: "penalties", label: "Penalties", text: "three equal parts: penalties earned, how many they score, and not giving any away. Someone who has never taken one still gets 21 of the 33 points for scoring." },
    { key: "potm", label: "POTM", text: "player of the match awards per game, compared with the best." },
    { key: "discipline", label: "Discipline", text: "fewer cards, warnings and bans per game than other players. A clean record is 100." },
  ],
  keeper: [
    { key: "savePercentage", label: "Save %", text: "saves out of all shots on target faced." },
    { key: "saves", label: "Total saves", text: "saves per game, compared with the best keeper." },
    { key: "defence", label: "Defence", text: "goals conceded per game. The keeper who concedes the fewest gets 100." },
    { key: "potm", label: "POTM", text: "player of the match awards per game, compared with the best keeper." },
    { key: "discipline", label: "Discipline", text: "fewer cards, warnings and bans per game than other players. A clean record is 100." },
    { key: "ga", label: "G/A", text: "goals and assists together per game, compared with the best keeper." },
  ],
};

/** Tells people how web ratings are decided. Closed until tapped. */
export function WebRatingGuide({ roles = ["outfield", "keeper"] }: { roles?: Role[] }) {
  return (
    <details className="group border-t border-border">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-sm font-semibold hover:bg-accent [&::-webkit-details-marker]:hidden">
        How are web ratings decided?
        <ChevronDown aria-hidden="true" className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" />
      </summary>
      <div className="space-y-4 px-4 pb-4 pt-1 text-sm text-muted-foreground">
        <p>Each corner of a player's web is scored out of 100. The web rating adds them up, with some corners counting more than others.</p>
        {roles.map((role) => (
          <section key={role}>
            <h3 className="mb-1.5 text-xs font-bold uppercase text-primary">{TITLES[role]}</h3>
            <ul className="list-disc space-y-1.5 pl-5">
              {GUIDE[role].map(({ key, label, text }) => <li key={key}><strong className="text-foreground">{label} ({WEIGHTS[role][key]}%):</strong> {text}</li>)}
            </ul>
          </section>
        ))}
        <p>“Compared with the best” means the best player gets 100 and someone with half as many gets 50.</p>
        <p>A player needs {WEB_GAMES} games to get a web rating, and {WEB_GAMES} in goal for a goalkeeper one. Anything that wasn't recorded, like saves in Season 2, is left out and the other corners count for more. Nobody loses points for penalties given away in Season 2, because those weren't recorded either.</p>
      </div>
    </details>
  );
}
