export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.17"
  }
  public: {
    Tables: {
      club_fund_grants: {
        Row: {
          amount_cr: number
          club_slug: string
          created_at: string
          granted_on: string
          id: string
          note: string | null
          season: number
        }
        ComputedFields: never
        Insert: {
          amount_cr: number
          club_slug: string
          created_at?: string
          granted_on?: string
          id?: string
          note?: string | null
          season: number
        }
        Update: {
          amount_cr?: number
          club_slug?: string
          created_at?: string
          granted_on?: string
          id?: string
          note?: string | null
          season?: number
        }
        Relationships: [
          {
            foreignKeyName: "club_fund_grants_club_slug_fkey"
            columns: ["club_slug"]
            isOneToOne: false
            referencedRelation: "clubs"
            referencedColumns: ["slug"]
          },
        ]
      }
      club_season_profiles: {
        Row: {
          club_slug: string
          created_at: string
          crest_path: string | null
          id: string
          name: string
          season: number
          short: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          club_slug: string
          created_at?: string
          crest_path?: string | null
          id?: string
          name: string
          season: number
          short: string
          updated_at?: string
        }
        Update: {
          club_slug?: string
          created_at?: string
          crest_path?: string | null
          id?: string
          name?: string
          season?: number
          short?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "club_season_profiles_club_slug_fkey"
            columns: ["club_slug"]
            isOneToOne: false
            referencedRelation: "clubs"
            referencedColumns: ["slug"]
          },
          {
            foreignKeyName: "club_season_profiles_season_fkey"
            columns: ["season"]
            isOneToOne: false
            referencedRelation: "seasons"
            referencedColumns: ["number"]
          },
        ]
      }
      clubs: {
        Row: {
          created_at: string
          crest_path: string | null
          first_season: number
          name: string
          short: string
          slug: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          crest_path?: string | null
          first_season?: number
          name: string
          short: string
          slug: string
        }
        Update: {
          created_at?: string
          crest_path?: string | null
          first_season?: number
          name?: string
          short?: string
          slug?: string
        }
        Relationships: []
      }
      match_cards: {
        Row: {
          card_type: string
          created_at: string
          id: string
          match_id: string
          minute: number | null
          player_id: string
        }
        ComputedFields: never
        Insert: {
          card_type: string
          created_at?: string
          id?: string
          match_id: string
          minute?: number | null
          player_id: string
        }
        Update: {
          card_type?: string
          created_at?: string
          id?: string
          match_id?: string
          minute?: number | null
          player_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "match_cards_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "match_cards_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
        ]
      }
      match_goals: {
        Row: {
          assist_id: string | null
          created_at: string
          id: string
          is_own_goal: boolean
          is_penalty: boolean
          match_id: string
          minute: number | null
          scorer_id: string
        }
        ComputedFields: never
        Insert: {
          assist_id?: string | null
          created_at?: string
          id?: string
          is_own_goal?: boolean
          is_penalty?: boolean
          match_id: string
          minute?: number | null
          scorer_id: string
        }
        Update: {
          assist_id?: string | null
          created_at?: string
          id?: string
          is_own_goal?: boolean
          is_penalty?: boolean
          match_id?: string
          minute?: number | null
          scorer_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "match_goals_assist_id_fkey"
            columns: ["assist_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "match_goals_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "match_goals_scorer_id_fkey"
            columns: ["scorer_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
        ]
      }
      match_lineups: {
        Row: {
          created_at: string
          goals_conceded: number | null
          id: string
          is_replacement: boolean
          match_id: string
          played: boolean
          player_id: string
          position_index: number
          role: string
          saves: number | null
          side: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          goals_conceded?: number | null
          id?: string
          is_replacement?: boolean
          match_id: string
          played?: boolean
          player_id: string
          position_index?: number
          role: string
          saves?: number | null
          side: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          goals_conceded?: number | null
          id?: string
          is_replacement?: boolean
          match_id?: string
          played?: boolean
          player_id?: string
          position_index?: number
          role?: string
          saves?: number | null
          side?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "match_lineups_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "match_lineups_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
        ]
      }
      match_penalty_events: {
        Row: {
          created_at: string
          event_type: string
          id: string
          match_id: string
          minute: number | null
          player_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_type: string
          id?: string
          match_id: string
          minute?: number | null
          player_id: string
        }
        Update: {
          created_at?: string
          event_type?: string
          id?: string
          match_id?: string
          minute?: number | null
          player_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "match_penalty_events_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "match_penalty_events_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
        ]
      }
      match_saves: {
        Row: {
          created_at: string
          id: string
          match_id: string
          minute: number | null
          player_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          match_id: string
          minute?: number | null
          player_id: string
        }
        Update: {
          created_at?: string
          id?: string
          match_id?: string
          minute?: number | null
          player_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "match_saves_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "match_saves_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
        ]
      }
      match_substitutions: {
        Row: {
          created_at: string
          id: string
          match_id: string
          minute: number | null
          player_in_id: string
          player_out_id: string
          side: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          match_id: string
          minute?: number | null
          player_in_id: string
          player_out_id: string
          side: string
        }
        Update: {
          created_at?: string
          id?: string
          match_id?: string
          minute?: number | null
          player_in_id?: string
          player_out_id?: string
          side?: string
        }
        Relationships: [
          {
            foreignKeyName: "match_substitutions_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "match_substitutions_player_in_id_fkey"
            columns: ["player_in_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "match_substitutions_player_out_id_fkey"
            columns: ["player_out_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
        ]
      }
      matches: {
        Row: {
          away_formation: string
          away_goals: number | null
          away_slug: string
          created_at: string
          extra_time_first: number
          extra_time_second: number
          home_formation: string
          home_goals: number | null
          home_slug: string
          id: string
          kickoff: string
          live_period: string
          matchday: number
          period_started_at: string | null
          potm_player_id: string | null
          round: string | null
          season: number
          shootout: NonNullable<Json>
          status: string
          venue: string | null
        }
        ComputedFields: never
        Insert: {
          away_formation?: string
          away_goals?: number | null
          away_slug: string
          created_at?: string
          extra_time_first?: number
          extra_time_second?: number
          home_formation?: string
          home_goals?: number | null
          home_slug: string
          id?: string
          kickoff?: string
          live_period?: string
          matchday?: number
          period_started_at?: string | null
          potm_player_id?: string | null
          round?: string | null
          season?: number
          shootout?: NonNullable<Json>
          status?: string
          venue?: string | null
        }
        Update: {
          away_formation?: string
          away_goals?: number | null
          away_slug?: string
          created_at?: string
          extra_time_first?: number
          extra_time_second?: number
          home_formation?: string
          home_goals?: number | null
          home_slug?: string
          id?: string
          kickoff?: string
          live_period?: string
          matchday?: number
          period_started_at?: string | null
          potm_player_id?: string | null
          round?: string | null
          season?: number
          shootout?: NonNullable<Json>
          status?: string
          venue?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "matches_potm_player_id_fkey"
            columns: ["potm_player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
        ]
      }
      players: {
        Row: {
          captain: boolean
          contact_preference: string | null
          created_at: string
          id: string
          introduced_season: number
          jersey_number: number | null
          loan_from_slug: string | null
          loan_until: string | null
          market_value: string | null
          matches_banned: number | null
          name: string
          phone: string | null
          position: string | null
          preferred_foot: string
          slug: string
          team_slug: string
          vice_captain: boolean
          warnings: number | null
        }
        ComputedFields: never
        Insert: {
          captain?: boolean
          contact_preference?: string | null
          created_at?: string
          id?: string
          introduced_season?: number
          jersey_number?: number | null
          loan_from_slug?: string | null
          loan_until?: string | null
          market_value?: string | null
          matches_banned?: number | null
          name: string
          phone?: string | null
          position?: string | null
          preferred_foot?: string
          slug: string
          team_slug: string
          vice_captain?: boolean
          warnings?: number | null
        }
        Update: {
          captain?: boolean
          contact_preference?: string | null
          created_at?: string
          id?: string
          introduced_season?: number
          jersey_number?: number | null
          loan_from_slug?: string | null
          loan_until?: string | null
          market_value?: string | null
          matches_banned?: number | null
          name?: string
          phone?: string | null
          position?: string | null
          preferred_foot?: string
          slug?: string
          team_slug?: string
          vice_captain?: boolean
          warnings?: number | null
        }
        Relationships: []
      }
      season_award_picks: {
        Row: {
          award: string
          created_at: string
          id: string
          player_id: string
          rank: number
          season: number
        }
        ComputedFields: never
        Insert: {
          award: string
          created_at?: string
          id?: string
          player_id: string
          rank: number
          season: number
        }
        Update: {
          award?: string
          created_at?: string
          id?: string
          player_id?: string
          rank?: number
          season?: number
        }
        Relationships: [
          {
            foreignKeyName: "season_award_picks_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
        ]
      }
      season_rosters: {
        Row: {
          captain: boolean
          created_at: string
          id: string
          loan_from_slug: string | null
          loan_until: string | null
          market_value: string | null
          player_id: string
          season: number
          team_slug: string
          updated_at: string
          vice_captain: boolean
        }
        ComputedFields: never
        Insert: {
          captain?: boolean
          created_at?: string
          id?: string
          loan_from_slug?: string | null
          loan_until?: string | null
          market_value?: string | null
          player_id: string
          season: number
          team_slug: string
          updated_at?: string
          vice_captain?: boolean
        }
        Update: {
          captain?: boolean
          created_at?: string
          id?: string
          loan_from_slug?: string | null
          loan_until?: string | null
          market_value?: string | null
          player_id?: string
          season?: number
          team_slug?: string
          updated_at?: string
          vice_captain?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "season_rosters_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
        ]
      }
      seasons: {
        Row: {
          created_at: string
          id: string
          label: string | null
          number: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          label?: string | null
          number: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          label?: string | null
          number?: number
          updated_at?: string
        }
        Relationships: []
      }
      transfers: {
        Row: {
          created_at: string
          deal_type: string
          fee_cr: number | null
          fee_payer_slug: string | null
          from_slug: string | null
          happened_on: string
          id: string
          loan_until: string | null
          note: string | null
          player_id: string
          season: number
          swap_player_id: string | null
          to_slug: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          deal_type?: string
          fee_cr?: number | null
          fee_payer_slug?: string | null
          from_slug?: string | null
          happened_on?: string
          id?: string
          loan_until?: string | null
          note?: string | null
          player_id: string
          season?: number
          swap_player_id?: string | null
          to_slug: string
        }
        Update: {
          created_at?: string
          deal_type?: string
          fee_cr?: number | null
          fee_payer_slug?: string | null
          from_slug?: string | null
          happened_on?: string
          id?: string
          loan_until?: string | null
          note?: string | null
          player_id?: string
          season?: number
          swap_player_id?: string | null
          to_slug?: string
        }
        Relationships: [
          {
            foreignKeyName: "transfers_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transfers_swap_player_id_fkey"
            columns: ["swap_player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      club_eligible: {
        Args: { p_season: number; p_slug: string }
        Returns: boolean
      }
      end_loan: {
        Args: { p_happened_on?: string; p_player_id: string; p_season: number }
        Returns: string
      }
      record_loan: {
        Args: {
          p_fee_cr?: number
          p_happened_on?: string
          p_loan_until?: string
          p_note?: string
          p_player_id: string
          p_season: number
          p_to_slug: string
        }
        Returns: string
      }
      record_transfer_deal: {
        Args: {
          p_deal_type: string
          p_fee_cr: number
          p_fee_payer_slug: string
          p_happened_on?: string
          p_note?: string
          p_player_id: string
          p_season: number
          p_swap_player_id?: string
          p_to_slug: string
        }
        Returns: string
      }
    }
    Enums: {
      app_role: "admin"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin"],
    },
  },
} as const
