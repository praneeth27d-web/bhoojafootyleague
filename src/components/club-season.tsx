import { createContext, useContext, type ReactNode } from "react";

const ClubSeasonContext = createContext<number | undefined>(undefined);

/** Historical rows carry their own season without changing the visitor's menu selection. */
export function ClubSeason({ season, children }: { season: number; children: ReactNode }) {
  return <ClubSeasonContext.Provider value={season}>{children}</ClubSeasonContext.Provider>;
}

export const useClubSeason = () => useContext(ClubSeasonContext);