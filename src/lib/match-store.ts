import { supabase } from "@/integrations/supabase/client";
import type { TablesUpdate } from "@/integrations/supabase/types";

type Result = { error: { message: string } | null };
export type GoalRow = { scorer_id: string; assist_id: string | null; minute: number; is_own_goal: boolean; is_penalty: boolean };
export type CardRow = { player_id: string; card_type: "yellow" | "red" | "second_yellow_red"; minute: number };
export type PenaltyRow = { player_id: string; event_type: "earned" | "missed" | "saved" | "conceded"; minute: number };

/** Everything the referee's live controls save. The practice match swaps in one that only lives on the page. */
export type MatchStore = {
  update: (patch: TablesUpdate<"matches">) => Promise<Result>;
  addGoal: (goal: GoalRow) => Promise<Result>;
  removeGoal: (id: string) => Promise<Result>;
  markPlayed: (playerIds: string[]) => Promise<Result>;
  addCard: (card: CardRow) => Promise<Result>;
  addPenaltyEvent: (event: PenaltyRow) => Promise<Result>;
  removeEvent: (table: "match_cards" | "match_penalty_events", id: string) => Promise<Result>;
};

export function databaseStore(matchId: string): MatchStore {
  return {
    update: async (patch) => await supabase.from("matches").update(patch).eq("id", matchId),
    addGoal: async (goal) => await supabase.from("match_goals").insert({ match_id: matchId, ...goal }),
    removeGoal: async (id) => await supabase.from("match_goals").delete().eq("id", id),
    markPlayed: async (playerIds) => await supabase.from("match_lineups").update({ played: true }).eq("match_id", matchId).in("player_id", playerIds),
    addCard: async (card) => await supabase.from("match_cards").insert({ match_id: matchId, ...card }),
    addPenaltyEvent: async (event) => await supabase.from("match_penalty_events").insert({ match_id: matchId, ...event }),
    removeEvent: async (table, id) => await supabase.from(table).delete().eq("id", id),
  };
}
