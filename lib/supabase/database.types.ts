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
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      businesses: {
        Row: {
          billing_cycle: string
          budget_cents: number | null
          capacity_new_customers: number | null
          created_at: string
          expected_retention_months: number | null
          id: string
          lab_candidates: NonNullable<Json>
          loss_limit_cents: number | null
          name: string
          offers_one_time: boolean
          offers_recurring: boolean
          one_time_direct_cost_cents: number | null
          one_time_revenue_cents: number | null
          owner_id: string
          radius_miles: number | null
          ranking_months: number
          recurring_direct_cost_cents: number | null
          recurring_revenue_cents: number | null
          recurring_share: number | null
          service_type: string
          zip: string
          street_marks: Json | null
        }
        ComputedFields: "street_marks"
        Insert: {
          billing_cycle?: string
          budget_cents?: number | null
          capacity_new_customers?: number | null
          created_at?: string
          expected_retention_months?: number | null
          id?: string
          lab_candidates?: NonNullable<Json>
          loss_limit_cents?: number | null
          name: string
          offers_one_time?: boolean
          offers_recurring?: boolean
          one_time_direct_cost_cents?: number | null
          one_time_revenue_cents?: number | null
          owner_id?: string
          radius_miles?: number | null
          ranking_months?: number
          recurring_direct_cost_cents?: number | null
          recurring_revenue_cents?: number | null
          recurring_share?: number | null
          service_type?: string
          zip?: string
        }
        Update: {
          billing_cycle?: string
          budget_cents?: number | null
          capacity_new_customers?: number | null
          created_at?: string
          expected_retention_months?: number | null
          id?: string
          lab_candidates?: NonNullable<Json>
          loss_limit_cents?: number | null
          name?: string
          offers_one_time?: boolean
          offers_recurring?: boolean
          one_time_direct_cost_cents?: number | null
          one_time_revenue_cents?: number | null
          owner_id?: string
          radius_miles?: number | null
          ranking_months?: number
          recurring_direct_cost_cents?: number | null
          recurring_revenue_cents?: number | null
          recurring_share?: number | null
          service_type?: string
          zip?: string
        }
        Relationships: []
      }
      covered_streets: {
        Row: {
          business_id: string
          covered_on: string
          street_id: string
        }
        ComputedFields: never
        Insert: {
          business_id: string
          covered_on: string
          street_id: string
        }
        Update: {
          business_id?: string
          covered_on?: string
          street_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "covered_streets_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      experiment_results: {
        Row: {
          attribution: string | null
          business_id: string
          direct_costs_cents: number | null
          ended_early_confirmed: boolean | null
          experiment_id: string
          exposure: number | null
          extra_costs_cents: number | null
          leads: number | null
          marketing_spend_cents: number | null
          notes: string
          paying_customers: number | null
          revenue_cents: number | null
          status: string
        }
        ComputedFields: never
        Insert: {
          attribution?: string | null
          business_id: string
          direct_costs_cents?: number | null
          ended_early_confirmed?: boolean | null
          experiment_id: string
          exposure?: number | null
          extra_costs_cents?: number | null
          leads?: number | null
          marketing_spend_cents?: number | null
          notes?: string
          paying_customers?: number | null
          revenue_cents?: number | null
          status?: string
        }
        Update: {
          attribution?: string | null
          business_id?: string
          direct_costs_cents?: number | null
          ended_early_confirmed?: boolean | null
          experiment_id?: string
          exposure?: number | null
          extra_costs_cents?: number | null
          leads?: number | null
          marketing_spend_cents?: number | null
          notes?: string
          paying_customers?: number | null
          revenue_cents?: number | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "experiment_results_experiment_id_business_id_fkey"
            columns: ["experiment_id", "business_id"]
            isOneToOne: false
            referencedRelation: "experiments"
            referencedColumns: ["id", "business_id"]
          },
        ]
      }
      experiment_shifts: {
        Row: {
          business_id: string
          date: string
          experiment_id: string
          exposure: number | null
          id: string
          leads: number | null
          notes: string
          paying_customers: number | null
          spend_cents: number | null
        }
        ComputedFields: never
        Insert: {
          business_id: string
          date: string
          experiment_id: string
          exposure?: number | null
          id?: string
          leads?: number | null
          notes?: string
          paying_customers?: number | null
          spend_cents?: number | null
        }
        Update: {
          business_id?: string
          date?: string
          experiment_id?: string
          exposure?: number | null
          id?: string
          leads?: number | null
          notes?: string
          paying_customers?: number | null
          spend_cents?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "experiment_shifts_experiment_id_business_id_fkey"
            columns: ["experiment_id", "business_id"]
            isOneToOne: false
            referencedRelation: "experiments"
            referencedColumns: ["id", "business_id"]
          },
        ]
      }
      experiments: {
        Row: {
          business_id: string
          channel: string
          created_at: string
          end_date: string | null
          forecast: NonNullable<Json>
          id: string
          neighborhood_id: string
          neighborhood_name: string
          promo_code: string
          start_date: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          business_id: string
          channel: string
          created_at?: string
          end_date?: string | null
          forecast: NonNullable<Json>
          id?: string
          neighborhood_id: string
          neighborhood_name: string
          promo_code: string
          start_date?: string | null
          status?: string
        }
        Update: {
          business_id?: string
          channel?: string
          created_at?: string
          end_date?: string | null
          forecast?: NonNullable<Json>
          id?: string
          neighborhood_id?: string
          neighborhood_name?: string
          promo_code?: string
          start_date?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "experiments_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "experiments_neighborhood_id_business_id_fkey"
            columns: ["neighborhood_id", "business_id"]
            isOneToOne: false
            referencedRelation: "neighborhoods"
            referencedColumns: ["id", "business_id"]
          },
        ]
      }
      neighborhoods: {
        Row: {
          business_id: string
          created_at: string
          excluded: boolean
          households: number | null
          id: string
          map_zone_id: string | null
          name: string
          notes: string
        }
        ComputedFields: never
        Insert: {
          business_id: string
          created_at?: string
          excluded?: boolean
          households?: number | null
          id?: string
          map_zone_id?: string | null
          name: string
          notes?: string
        }
        Update: {
          business_id?: string
          created_at?: string
          excluded?: boolean
          households?: number | null
          id?: string
          map_zone_id?: string | null
          name?: string
          notes?: string
        }
        Relationships: [
          {
            foreignKeyName: "neighborhoods_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      recommendations: {
        Row: {
          business_id: string
          candidates: NonNullable<Json>
          created_at: string
          economics: NonNullable<Json>
          id: string
          limits: NonNullable<Json>
          result: NonNullable<Json>
          rule_version: string
        }
        ComputedFields: never
        Insert: {
          business_id: string
          candidates: NonNullable<Json>
          created_at?: string
          economics: NonNullable<Json>
          id?: string
          limits: NonNullable<Json>
          result: NonNullable<Json>
          rule_version: string
        }
        Update: {
          business_id?: string
          candidates?: NonNullable<Json>
          created_at?: string
          economics?: NonNullable<Json>
          id?: string
          limits?: NonNullable<Json>
          result?: NonNullable<Json>
          rule_version?: string
        }
        Relationships: [
          {
            foreignKeyName: "recommendations_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      scan_days: {
        Row: {
          day: string
          experiment_id: string
          scans: number
        }
        ComputedFields: never
        Insert: {
          day: string
          experiment_id: string
          scans: number
        }
        Update: {
          day?: string
          experiment_id?: string
          scans?: number
        }
        Relationships: [
          {
            foreignKeyName: "scan_days_experiment_id_fkey"
            columns: ["experiment_id"]
            isOneToOne: false
            referencedRelation: "scan_links"
            referencedColumns: ["experiment_id"]
          },
        ]
      }
      scan_links: {
        Row: {
          business_id: string
          contact: string
          created_at: string
          experiment_id: string
          token: string
        }
        ComputedFields: never
        Insert: {
          business_id: string
          contact?: string
          created_at?: string
          experiment_id: string
          token: string
        }
        Update: {
          business_id?: string
          contact?: string
          created_at?: string
          experiment_id?: string
          token?: string
        }
        Relationships: [
          {
            foreignKeyName: "scan_links_experiment_id_business_id_fkey"
            columns: ["experiment_id", "business_id"]
            isOneToOne: false
            referencedRelation: "experiments"
            referencedColumns: ["id", "business_id"]
          },
        ]
      }
      sharing_consent: {
        Row: {
          business_id: string
          shares_anonymized_results: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          business_id: string
          shares_anonymized_results?: boolean
          updated_at?: string
        }
        Update: {
          business_id?: string
          shares_anonymized_results?: boolean
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "sharing_consent_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: true
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      complete_experiment: {
        Args: { p_end_date: string; p_experiment_id: string; p_result: Json }
        Returns: undefined
      }
      count_scan: { Args: { p_day: string; p_token: string }; Returns: boolean }
      scan_page: { Args: { p_token: string }; Returns: Json }
      street_marks: {
        Args: { "": Database["public"]["Tables"]["businesses"]["Row"] }
        Returns: {
          error: true
        } & "the function public.street_marks with parameter or with a single unnamed json/jsonb parameter, but no matches were found in the schema cache"
      }
      take_attempt: {
        Args: { p_key: string; p_limit: number; p_seconds: number }
        Returns: boolean
      }
    }
    Enums: {
      [_ in never]: never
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
    Enums: {},
  },
} as const
