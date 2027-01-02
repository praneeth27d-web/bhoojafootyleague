export type Team = {
  slug: string;
  name: string;
  short: string;
};

export type Player = {
  id: string;
  slug: string;
  name: string;
  teamSlug: string;
  captain: boolean;
  viceCaptain: boolean;
  loanFromSlug: string | null;
  loanUntil: string | null;
  /** False when the player exists but has no club in the season being viewed. */
  inSquad?: boolean;
  /** Place in the club's hierarchy for the season, when the league admin has set one. */
  squadOrder?: number | null;
  jerseyNumber: number | null;
  position: string | null;
  marketValue: string | null;
  preferredFoot: string | null;
  phone: string | null;
  contactPreference: "call" | "whatsapp" | "both" | null;
  warnings: number;
  matchesBanned: number;
  appearances: number;
  goals: number;
  hatTricks: number;
  ownGoals: number;
  assists: number;
  potm: number;
  penaltyGoals: number;
  penaltiesMissed: number;
  penaltiesEarned: number;
  penaltyConversion: number | null;
  /** These three are null for seasons that never recorded them. */
  penaltySaves: number | null;
  penaltySaveRate: number | null;
  penaltiesGivenAway: number | null;
  yellowCards: number;
  redCards: number;
  /** Goalkeeper saves; missing until the referee can record them. */
  saves?: number | null;
  /** Saves out of saves plus goals conceded, or null for someone who never kept goal with saves recorded. */
  savePercentage: number | null;
};

export type MatchGoal = {
  id: string;
  minute: number | null;
  scorerId: string;
  scorerSlug: string;
  scorerName: string;
  scorerTeamSlug: string | null;
  assistId: string | null;
  assistSlug: string | null;
  assistName: string | null;
  isPenalty: boolean;
  isOwnGoal: boolean;
  /** When the referee saved it: the real order of events, as minutes overlap in stoppage time. */
  recordedAt?: string | null;
};

export type MatchLineup = {
  id: string;
  playerId: string;
  playerSlug: string;
  playerName: string;
  playerTeamSlug: string | null;
  jerseyNumber: number | null;
  captain: boolean;
  viceCaptain: boolean;
  side: "home" | "away";
  role: "starter" | "substitute";
  positionIndex: number;
  played: boolean;
  isReplacement: boolean;
  /** Market value for the match's season. */
  marketValue?: string | null;
  /** Saves made in this match; missing until the referee can record them. */
  saves?: number | null;
  /** Goals let in while in goal, entered in League Admin. Null means worked out automatically. */
  goalsConceded?: number | null;
};

export type MatchCard = { recordedAt?: string | null;
  id: string;
  playerId: string;
  playerName: string;
  side: "home" | "away";
  minute: number | null;
  cardType: "yellow" | "red" | "second_yellow_red";
};

/** How each penalty event reads in a list. */
export const PENALTY_EVENT_LABELS: Record<MatchPenaltyEvent["eventType"], string> = { earned: "Penalty earned", missed: "Penalty missed", saved: "Penalty saved", conceded: "Penalty given away" };

export type MatchPenaltyEvent = { recordedAt?: string | null;
  id: string;
  playerId: string;
  playerName: string;
  side: "home" | "away";
  minute: number | null;
  /** "saved" is the keeper who stopped it and "conceded" the player who gave it away. */
  eventType: "earned" | "missed" | "saved" | "conceded";
};

export type MatchSubstitution = { recordedAt?: string | null; id: string; side: "home" | "away"; minute: number | null; playerOutId: string; playerOutName: string; playerInId: string; playerInName: string };
export type MatchSave = { id: string; playerId: string; playerName: string; side: "home" | "away"; minute: number | null; recordedAt?: string | null };

export type Match = {
  id: string;
  season: number;
  round?: string | null;
  matchday: number;
  date: string; // ISO

  homeSlug: string;
  awaySlug: string;
  venue?: string | null;
  status: "completed" | "upcoming" | "live";
  livePeriod: "first" | "half_time" | "second" | "et_break" | "et_first" | "et_half_time" | "et_second" | "penalties" | "full_time";
  /** Penalty shootout kicks in order (extra time knockout ties). */
  shootout?: { side: "home" | "away"; scored: boolean }[];
  periodStartedAt: string | null;
  extraTimeFirst: number;
  extraTimeSecond: number;
  homeGoals?: number | null;
  awayGoals?: number | null;
  goals: MatchGoal[];
  lineups: MatchLineup[];
  cards: MatchCard[];
  penaltyEvents: MatchPenaltyEvent[];
  saveEvents?: MatchSave[];
  substitutions?: MatchSubstitution[];
  homeFormation: string;
  awayFormation: string;
  potmId?: string | null;
  potmSlug?: string | null;
  potmName?: string | null;
  potmTeamSlug?: string | null;
};

export type Transfer = {
  id: string;
  playerId: string;
  playerName: string;
  playerSlug: string;
  fromSlug: string | null;
  toSlug: string;
  date: string;
  note: string | null;
  season: number;
  dealType: "legacy" | "cash" | "swap" | "loan" | "loan_return";
  loanUntil: string | null;
  feeCr: number | null;
  feePayerSlug: string | null;
  swapPlayerId: string | null;
  swapPlayerName: string | null;
  swapPlayerSlug: string | null;
};

export const teams: Team[] = [
  { slug: "ac-milan", name: "Manchester City", short: "MCI" },
  { slug: "real-madrid", name: "Real Madrid", short: "RMA" },
  { slug: "juventus", name: "AC Milan", short: "JUV" },
  { slug: "chelsea", name: "Bayern", short: "CHE" },
  { slug: "arsenal", name: "PSG", short: "ARS" },
];

export const slugify = (name: string) =>
  name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

// Clubs that joined from Season 3 onwards; kept out of `teams` so earlier seasons stay unchanged.
export const laterTeams: Team[] = [{ slug: "barcelona", name: "Manchester United", short: "BAR" }];
const builtIn = [...teams, ...laterTeams];
let known: Team[] = builtIn;
/** Called with the clubs from the database each time they load, so new and renamed clubs show everywhere. */
export const setKnownClubs = (clubs: Team[]) => {
  known = [...clubs, ...builtIn.filter((t) => !clubs.some((c) => c.slug === t.slug))];
};
export const getTeam = (slug: string) => known.find((t) => t.slug === slug);
export const teamName = (slug: string) => getTeam(slug)?.name ?? slug;

const IST_TIME_ZONE = "Asia/Kolkata";

const kickoffFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: IST_TIME_ZONE,
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

const shortDateFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: IST_TIME_ZONE,
  day: "numeric",
  month: "short",
});

export function istInputToIso(value: string) {
  if (!value) return null;
  const parsed = new Date(`${value}:00+05:30`);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}

export function isoToIstInput(iso: string) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: IST_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(iso));
  const value = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? "";
  return `${value("year")}-${value("month")}-${value("day")}T${value("hour")}:${value("minute")}`;
}

export type StandingRow = {
  pos: number;
  team: Team;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  gf: number;
  ga: number;
  gd: number;
  points: number;
};

export function computeStandings(matches: Match[], eligibleTeams: Team[] = teams): StandingRow[] {
  const base = new Map(
    eligibleTeams.map((t) => [t.slug, { team: t, played: 0, won: 0, drawn: 0, lost: 0, gf: 0, ga: 0 }]),
  );

  for (const m of matches.filter((m) => m.status === "completed")) {
    const home = base.get(m.homeSlug);
    const away = base.get(m.awaySlug);
    if (!home || !away) continue;
    const hg = m.homeGoals ?? 0;
    const ag = m.awayGoals ?? 0;
    home.played++;
    away.played++;
    home.gf += hg;
    home.ga += ag;
    away.gf += ag;
    away.ga += hg;
    if (hg > ag) {
      home.won++;
      away.lost++;
    } else if (hg < ag) {
      away.won++;
      home.lost++;
    } else {
      home.drawn++;
      away.drawn++;
    }
  }

  return [...base.values()]
    .map((r) => ({
      ...r,
      gd: r.gf - r.ga,
      points: r.won * 3 + r.drawn,
    }))
    .sort(
      (a, b) =>
        b.points - a.points || b.gd - a.gd || b.gf - a.gf || a.team.name.localeCompare(b.team.name),
    )
    .map((r, i) => ({ pos: i + 1, ...r }));
}

export function formatKickoff(iso: string) {
  return kickoffFormatter.format(new Date(iso)).replace(" at ", ", ");
}

export function formatShortDate(iso: string) {
  return shortDateFormatter.format(new Date(iso));
}
