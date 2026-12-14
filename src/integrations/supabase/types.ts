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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      bachs_access: {
        Row: {
          paid_through: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          paid_through: string
          updated_at?: string
          user_id: string
        }
        Update: {
          paid_through?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "bachs_access_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      bachs_checkouts: {
        Row: {
          checkout_id: string | null
          checkout_url: string | null
          created_at: string
          expires_at: string
          id: string
          request_body: NonNullable<Json>
          user_id: string
        }
        ComputedFields: never
        Insert: {
          checkout_id?: string | null
          checkout_url?: string | null
          created_at?: string
          expires_at: string
          id: string
          request_body: NonNullable<Json>
          user_id: string
        }
        Update: {
          checkout_id?: string | null
          checkout_url?: string | null
          created_at?: string
          expires_at?: string
          id?: string
          request_body?: NonNullable<Json>
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "bachs_checkouts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      bachs_events: {
        Row: {
          attempts: number
          checkout_id: string | null
          event_id: string
          event_type: string
          payment_id: string | null
          processed_at: string | null
          received_at: string
          result: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          checkout_id?: string | null
          event_id: string
          event_type: string
          payment_id?: string | null
          processed_at?: string | null
          received_at?: string
          result?: string | null
          status?: string
        }
        Update: {
          attempts?: number
          checkout_id?: string | null
          event_id?: string
          event_type?: string
          payment_id?: string | null
          processed_at?: string | null
          received_at?: string
          result?: string | null
          status?: string
        }
        Relationships: []
      }
      bachs_payments: {
        Row: {
          checkout_id: string
          created_at: string
          event_id: string
          paid_through: string
          payment_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          checkout_id: string
          created_at?: string
          event_id: string
          paid_through: string
          payment_id: string
          user_id: string
        }
        Update: {
          checkout_id?: string
          created_at?: string
          event_id?: string
          paid_through?: string
          payment_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "bachs_payments_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "bachs_events"
            referencedColumns: ["event_id"]
          },
          {
            foreignKeyName: "bachs_payments_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      billing_checkout_locks: {
        Row: {
          attempt_id: string
          expires_at: string
          provider: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          attempt_id: string
          expires_at: string
          provider: string
          user_id: string
        }
        Update: {
          attempt_id?: string
          expires_at?: string
          provider?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "billing_checkout_locks_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      farm_scores: {
        Row: {
          components: NonNullable<Json>
          computed_at: string
          flags: NonNullable<Json>
          id: string
          months_of_records: number
          score: number | null
          summary: NonNullable<Json>
          user_id: string
        }
        ComputedFields: never
        Insert: {
          components?: NonNullable<Json>
          computed_at?: string
          flags?: NonNullable<Json>
          id?: string
          months_of_records?: number
          score?: number | null
          summary?: NonNullable<Json>
          user_id: string
        }
        Update: {
          components?: NonNullable<Json>
          computed_at?: string
          flags?: NonNullable<Json>
          id?: string
          months_of_records?: number
          score?: number | null
          summary?: NonNullable<Json>
          user_id?: string
        }
        Relationships: []
      }
      finance_records: {
        Row: {
          amount: number
          category: string
          created_at: string
          flock_id: string | null
          id: string
          notes: string | null
          record_date: string
          type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          category: string
          created_at?: string
          flock_id?: string | null
          id?: string
          notes?: string | null
          record_date?: string
          type: string
          user_id: string
        }
        Update: {
          amount?: number
          category?: string
          created_at?: string
          flock_id?: string | null
          id?: string
          notes?: string | null
          record_date?: string
          type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "finance_records_flock_id_fkey"
            columns: ["flock_id"]
            isOneToOne: false
            referencedRelation: "flocks"
            referencedColumns: ["id"]
          },
        ]
      }
      flocks: {
        Row: {
          acquisition_date: string | null
          bird_type: string
          breed: string | null
          created_at: string
          current_count: number
          date_acquired: string
          flock_type: string | null
          id: string
          initial_count: number
          mortality_count: number
          name: string
          notes: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          acquisition_date?: string | null
          bird_type?: string
          breed?: string | null
          created_at?: string
          current_count?: number
          date_acquired?: string
          flock_type?: string | null
          id?: string
          initial_count?: number
          mortality_count?: number
          name: string
          notes?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          acquisition_date?: string | null
          bird_type?: string
          breed?: string | null
          created_at?: string
          current_count?: number
          date_acquired?: string
          flock_type?: string | null
          id?: string
          initial_count?: number
          mortality_count?: number
          name?: string
          notes?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      onboarding_state: {
        Row: {
          created_at: string
          dismissed: boolean
          tour_completed: boolean
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          dismissed?: boolean
          tour_completed?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          dismissed?: boolean
          tour_completed?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      production_records: {
        Row: {
          amount_sold: number
          broken_eggs: number
          crates_sold: number
          created_at: string
          eggs_collected: number
          feed_kg: number | null
          flock_id: string | null
          id: string
          notes: string | null
          record_date: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_sold?: number
          broken_eggs?: number
          crates_sold?: number
          created_at?: string
          eggs_collected?: number
          feed_kg?: number | null
          flock_id?: string | null
          id?: string
          notes?: string | null
          record_date?: string
          user_id: string
        }
        Update: {
          amount_sold?: number
          broken_eggs?: number
          crates_sold?: number
          created_at?: string
          eggs_collected?: number
          feed_kg?: number | null
          flock_id?: string | null
          id?: string
          notes?: string | null
          record_date?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "production_records_flock_id_fkey"
            columns: ["flock_id"]
            isOneToOne: false
            referencedRelation: "flocks"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          display_name: string | null
          farm_name: string | null
          id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_name?: string | null
          farm_name?: string | null
          id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          display_name?: string | null
          farm_name?: string | null
          id?: string
          updated_at?: string
        }
        Relationships: []
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: string
          last_sent_at: string | null
          p256dh: string
          user_agent: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          last_sent_at?: string | null
          p256dh: string
          user_agent?: string | null
          user_id: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          last_sent_at?: string | null
          p256dh?: string
          user_agent?: string | null
          user_id?: string
        }
        Relationships: []
      }
      reminder_log: {
        Row: {
          id: string
          result: string
          sent_at: string
          sent_on: string
          slot: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          result: string
          sent_at?: string
          sent_on?: string
          slot: string
          user_id: string
        }
        Update: {
          id?: string
          result?: string
          sent_at?: string
          sent_on?: string
          slot?: string
          user_id?: string
        }
        Relationships: []
      }
      report_shares: {
        Row: {
          created_at: string
          expires_at: string
          id: string
          label: string | null
          last_viewed_at: string | null
          revoked_at: string | null
          token: string
          user_id: string
          view_count: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at: string
          id?: string
          label?: string | null
          last_viewed_at?: string | null
          revoked_at?: string | null
          token?: string
          user_id: string
          view_count?: number
        }
        Update: {
          created_at?: string
          expires_at?: string
          id?: string
          label?: string | null
          last_viewed_at?: string | null
          revoked_at?: string | null
          token?: string
          user_id?: string
          view_count?: number
        }
        Relationships: []
      }
      subscribers: {
        Row: {
          created_at: string
          current_period_end: string | null
          id: string
          payment_provider: string | null
          paystack_customer_code: string | null
          paystack_email_token: string | null
          paystack_subscription_code: string | null
          status: string
          trial_ends_at: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          current_period_end?: string | null
          id?: string
          payment_provider?: string | null
          paystack_customer_code?: string | null
          paystack_email_token?: string | null
          paystack_subscription_code?: string | null
          status?: string
          trial_ends_at?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          current_period_end?: string | null
          id?: string
          payment_provider?: string | null
          paystack_customer_code?: string | null
          paystack_email_token?: string | null
          paystack_subscription_code?: string | null
          status?: string
          trial_ends_at?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      vaccinations: {
        Row: {
          administered: boolean
          administered_date: string | null
          created_at: string
          flock_id: string | null
          id: string
          notes: string | null
          scheduled_date: string
          user_id: string
          vaccine_name: string
        }
        ComputedFields: never
        Insert: {
          administered?: boolean
          administered_date?: string | null
          created_at?: string
          flock_id?: string | null
          id?: string
          notes?: string | null
          scheduled_date: string
          user_id: string
          vaccine_name: string
        }
        Update: {
          administered?: boolean
          administered_date?: string | null
          created_at?: string
          flock_id?: string | null
          id?: string
          notes?: string | null
          scheduled_date?: string
          user_id?: string
          vaccine_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "vaccinations_flock_id_fkey"
            columns: ["flock_id"]
            isOneToOne: false
            referencedRelation: "flocks"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      apply_bachs_payment: {
        Args: {
          p_checkout_id: string
          p_event_id: string
          p_payment_id: string
          p_user_id: string
        }
        Returns: string
      }
      compute_farm_score: { Args: { p_user_id: string }; Returns: Json }
      get_shared_report: { Args: { p_token: string }; Returns: Json }
      reminder_recipients: {
        Args: { p_slot: string }
        Returns: {
          user_id: string
        }[]
      }
      reserve_billing_checkout: {
        Args: { p_attempt_id: string; p_provider: string; p_user_id: string }
        Returns: undefined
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
