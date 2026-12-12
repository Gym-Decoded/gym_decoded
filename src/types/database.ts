export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  public: {
    Tables: {
      activity_days: {
        Row: {
          day: string;
          first_seen_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          day: string;
          first_seen_at?: string;
          user_id: string;
        };
        Update: {
          day?: string;
          first_seen_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "activity_days_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      activity_entries: {
        Row: {
          activity_type: string;
          client_request_id: string | null;
          created_at: string;
          duration_minutes: number;
          energy_kcal: number | null;
          id: number;
          logged_on: string;
          note: string | null;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          activity_type: string;
          client_request_id?: string | null;
          created_at?: string;
          duration_minutes: number;
          energy_kcal?: number | null;
          id?: never;
          logged_on: string;
          note?: string | null;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          activity_type?: string;
          client_request_id?: string | null;
          created_at?: string;
          duration_minutes?: number;
          energy_kcal?: number | null;
          id?: never;
          logged_on?: string;
          note?: string | null;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "activity_entries_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      consent_events: {
        Row: {
          created_at: string;
          document_version: string | null;
          granted: boolean;
          id: number;
          kind: Database["public"]["Enums"]["consent_kind"];
          source: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          document_version?: string | null;
          granted: boolean;
          id?: never;
          kind: Database["public"]["Enums"]["consent_kind"];
          source?: string;
          user_id?: string;
        };
        Update: {
          created_at?: string;
          document_version?: string | null;
          granted?: boolean;
          id?: never;
          kind?: Database["public"]["Enums"]["consent_kind"];
          source?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "consent_events_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      equipment: {
        Row: {
          code: string;
          name_cs: string;
          sort: number;
        };
        ComputedFields: never;
        Insert: {
          code: string;
          name_cs: string;
          sort: number;
        };
        Update: {
          code?: string;
          name_cs?: string;
          sort?: number;
        };
        Relationships: [];
      };
      exercise_favorites: {
        Row: {
          created_at: string;
          exercise_id: number;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          exercise_id: number;
          user_id?: string;
        };
        Update: {
          created_at?: string;
          exercise_id?: number;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "exercise_favorites_exercise_id_fkey";
            columns: ["exercise_id"];
            isOneToOne: false;
            referencedRelation: "exercises";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "exercise_favorites_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      exercises: {
        Row: {
          archived_at: string | null;
          cardio_type: string | null;
          created_at: string;
          description: string | null;
          equipment: string | null;
          id: number;
          kind: string;
          met: number;
          muscle_group: string;
          name: string;
          owner_id: string | null;
          search_text: string | null;
          secondary_muscle_groups: string[];
          slug: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          archived_at?: string | null;
          cardio_type?: string | null;
          created_at?: string;
          description?: string | null;
          equipment?: string | null;
          id?: never;
          kind?: string;
          met?: number;
          muscle_group: string;
          name: string;
          owner_id?: string | null;
          search_text?: never;
          secondary_muscle_groups?: string[];
          slug?: string | null;
          updated_at?: string;
        };
        Update: {
          archived_at?: string | null;
          cardio_type?: string | null;
          created_at?: string;
          description?: string | null;
          equipment?: string | null;
          id?: never;
          kind?: string;
          met?: number;
          muscle_group?: string;
          name?: string;
          owner_id?: string | null;
          search_text?: never;
          secondary_muscle_groups?: string[];
          slug?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "exercises_equipment_fkey";
            columns: ["equipment"];
            isOneToOne: false;
            referencedRelation: "equipment";
            referencedColumns: ["code"];
          },
          {
            foreignKeyName: "exercises_muscle_group_fkey";
            columns: ["muscle_group"];
            isOneToOne: false;
            referencedRelation: "muscle_groups";
            referencedColumns: ["code"];
          },
          {
            foreignKeyName: "exercises_owner_id_fkey";
            columns: ["owner_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      food_capture_drafts: {
        Row: {
          confirmed_at: string | null;
          created_at: string;
          error: string | null;
          id: string;
          kind: Database["public"]["Enums"]["capture_kind"];
          logged_on: string;
          meal: Database["public"]["Enums"]["meal_type"] | null;
          media_path: string | null;
          result: Json | null;
          status: Database["public"]["Enums"]["capture_status"];
          transcript: string | null;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          confirmed_at?: string | null;
          created_at?: string;
          error?: string | null;
          id?: string;
          kind: Database["public"]["Enums"]["capture_kind"];
          logged_on: string;
          meal?: Database["public"]["Enums"]["meal_type"] | null;
          media_path?: string | null;
          result?: Json | null;
          status?: Database["public"]["Enums"]["capture_status"];
          transcript?: string | null;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          confirmed_at?: string | null;
          created_at?: string;
          error?: string | null;
          id?: string;
          kind?: Database["public"]["Enums"]["capture_kind"];
          logged_on?: string;
          meal?: Database["public"]["Enums"]["meal_type"] | null;
          media_path?: string | null;
          result?: Json | null;
          status?: Database["public"]["Enums"]["capture_status"];
          transcript?: string | null;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "food_capture_drafts_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      food_log_entries: {
        Row: {
          amount: number | null;
          base_unit: Database["public"]["Enums"]["base_unit"];
          brand: string | null;
          carbs_g: number | null;
          client_request_id: string | null;
          counts_as_water: boolean;
          created_at: string;
          energy_kcal: number | null;
          fat_g: number | null;
          fiber_g: number | null;
          food_id: number | null;
          group_id: number | null;
          id: number;
          kind: Database["public"]["Enums"]["food_kind"];
          logged_on: string;
          meal: Database["public"]["Enums"]["meal_type"];
          name: string;
          nutrients: NonNullable<Json>;
          portion_id: number | null;
          portion_label: string | null;
          protein_g: number | null;
          quantity: number;
          recipe_photo_data: string | null;
          salt_g: number | null;
          saturated_fat_g: number | null;
          servings: number;
          source: Database["public"]["Enums"]["log_source"];
          sugars_g: number | null;
          updated_at: string;
          user_id: string;
          water_ml: number | null;
        };
        ComputedFields: never;
        Insert: {
          amount?: never;
          base_unit?: Database["public"]["Enums"]["base_unit"];
          brand?: string | null;
          carbs_g?: never;
          client_request_id?: string | null;
          counts_as_water?: boolean;
          created_at?: string;
          energy_kcal?: never;
          fat_g?: never;
          fiber_g?: never;
          food_id?: number | null;
          group_id?: number | null;
          id?: never;
          kind?: Database["public"]["Enums"]["food_kind"];
          logged_on: string;
          meal: Database["public"]["Enums"]["meal_type"];
          name: string;
          nutrients?: NonNullable<Json>;
          portion_id?: number | null;
          portion_label?: string | null;
          protein_g?: never;
          quantity?: number;
          recipe_photo_data?: string | null;
          salt_g?: never;
          saturated_fat_g?: never;
          servings?: number;
          source?: Database["public"]["Enums"]["log_source"];
          sugars_g?: never;
          updated_at?: string;
          user_id?: string;
          water_ml?: never;
        };
        Update: {
          amount?: never;
          base_unit?: Database["public"]["Enums"]["base_unit"];
          brand?: string | null;
          carbs_g?: never;
          client_request_id?: string | null;
          counts_as_water?: boolean;
          created_at?: string;
          energy_kcal?: never;
          fat_g?: never;
          fiber_g?: never;
          food_id?: number | null;
          group_id?: number | null;
          id?: never;
          kind?: Database["public"]["Enums"]["food_kind"];
          logged_on?: string;
          meal?: Database["public"]["Enums"]["meal_type"];
          name?: string;
          nutrients?: NonNullable<Json>;
          portion_id?: number | null;
          portion_label?: string | null;
          protein_g?: never;
          quantity?: number;
          recipe_photo_data?: string | null;
          salt_g?: never;
          saturated_fat_g?: never;
          servings?: number;
          source?: Database["public"]["Enums"]["log_source"];
          sugars_g?: never;
          updated_at?: string;
          user_id?: string;
          water_ml?: never;
        };
        Relationships: [
          {
            foreignKeyName: "food_log_entries_food_id_fkey";
            columns: ["food_id"];
            isOneToOne: false;
            referencedRelation: "foods";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "food_log_entries_group_fkey";
            columns: ["group_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "food_log_groups";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "food_log_entries_portion_id_fkey";
            columns: ["portion_id"];
            isOneToOne: false;
            referencedRelation: "food_portions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "food_log_entries_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      food_log_groups: {
        Row: {
          client_request_id: string | null;
          created_at: string;
          id: number;
          logged_on: string;
          meal: Database["public"]["Enums"]["meal_type"];
          name: string;
          saved_meal_id: number | null;
          source: Database["public"]["Enums"]["log_source"];
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          client_request_id?: string | null;
          created_at?: string;
          id?: never;
          logged_on: string;
          meal: Database["public"]["Enums"]["meal_type"];
          name: string;
          saved_meal_id?: number | null;
          source?: Database["public"]["Enums"]["log_source"];
          user_id?: string;
        };
        Update: {
          client_request_id?: string | null;
          created_at?: string;
          id?: never;
          logged_on?: string;
          meal?: Database["public"]["Enums"]["meal_type"];
          name?: string;
          saved_meal_id?: number | null;
          source?: Database["public"]["Enums"]["log_source"];
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "food_log_groups_saved_meal_id_fkey";
            columns: ["saved_meal_id"];
            isOneToOne: false;
            referencedRelation: "saved_meal_totals";
            referencedColumns: ["saved_meal_id"];
          },
          {
            foreignKeyName: "food_log_groups_saved_meal_id_fkey";
            columns: ["saved_meal_id"];
            isOneToOne: false;
            referencedRelation: "saved_meals";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "food_log_groups_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      food_portions: {
        Row: {
          created_at: string;
          food_id: number;
          id: number;
          is_default: boolean;
          kind: Database["public"]["Enums"]["portion_kind"];
          label: string;
          quantity: number;
          sort: number;
          source_label: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          food_id: number;
          id?: never;
          is_default?: boolean;
          kind: Database["public"]["Enums"]["portion_kind"];
          label: string;
          quantity: number;
          sort?: number;
          source_label?: string | null;
        };
        Update: {
          created_at?: string;
          food_id?: number;
          id?: never;
          is_default?: boolean;
          kind?: Database["public"]["Enums"]["portion_kind"];
          label?: string;
          quantity?: number;
          sort?: number;
          source_label?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "food_portions_food_id_fkey";
            columns: ["food_id"];
            isOneToOne: false;
            referencedRelation: "foods";
            referencedColumns: ["id"];
          },
        ];
      };
      foods: {
        Row: {
          alcohol_vol_percent: number | null;
          barcode: string | null;
          base_unit: Database["public"]["Enums"]["base_unit"];
          brand: string | null;
          carbs_g: number | null;
          categories: string[];
          client_request_id: string | null;
          created_at: string;
          energy_kcal: number | null;
          fat_g: number | null;
          fiber_g: number | null;
          id: number;
          image_url: string | null;
          import_run_id: number | null;
          kind: Database["public"]["Enums"]["food_kind"];
          name: string;
          nutrients: NonNullable<Json>;
          nutrition_prepared: boolean;
          owner_id: string | null;
          popularity: number;
          protein_g: number | null;
          quantity_text: string | null;
          retired_at: string | null;
          salt_g: number | null;
          saturated_fat_g: number | null;
          search_text: string | null;
          source: Database["public"]["Enums"]["food_source"];
          source_ref: string | null;
          sugars_g: number | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          alcohol_vol_percent?: number | null;
          barcode?: string | null;
          base_unit?: Database["public"]["Enums"]["base_unit"];
          brand?: string | null;
          carbs_g?: never;
          categories?: string[];
          client_request_id?: string | null;
          created_at?: string;
          energy_kcal?: never;
          fat_g?: never;
          fiber_g?: never;
          id?: never;
          image_url?: string | null;
          import_run_id?: number | null;
          kind?: Database["public"]["Enums"]["food_kind"];
          name: string;
          nutrients?: NonNullable<Json>;
          nutrition_prepared?: boolean;
          owner_id?: string | null;
          popularity?: number;
          protein_g?: never;
          quantity_text?: string | null;
          retired_at?: string | null;
          salt_g?: never;
          saturated_fat_g?: never;
          search_text?: never;
          source?: Database["public"]["Enums"]["food_source"];
          source_ref?: string | null;
          sugars_g?: never;
          updated_at?: string;
        };
        Update: {
          alcohol_vol_percent?: number | null;
          barcode?: string | null;
          base_unit?: Database["public"]["Enums"]["base_unit"];
          brand?: string | null;
          carbs_g?: never;
          categories?: string[];
          client_request_id?: string | null;
          created_at?: string;
          energy_kcal?: never;
          fat_g?: never;
          fiber_g?: never;
          id?: never;
          image_url?: string | null;
          import_run_id?: number | null;
          kind?: Database["public"]["Enums"]["food_kind"];
          name?: string;
          nutrients?: NonNullable<Json>;
          nutrition_prepared?: boolean;
          owner_id?: string | null;
          popularity?: number;
          protein_g?: never;
          quantity_text?: string | null;
          retired_at?: string | null;
          salt_g?: never;
          saturated_fat_g?: never;
          search_text?: never;
          source?: Database["public"]["Enums"]["food_source"];
          source_ref?: string | null;
          sugars_g?: never;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "foods_owner_id_fkey";
            columns: ["owner_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      friend_requests: {
        Row: {
          addressee_id: string;
          created_at: string;
          id: number;
          requester_id: string;
          responded_at: string | null;
          status: Database["public"]["Enums"]["friend_request_status"];
        };
        ComputedFields: never;
        Insert: {
          addressee_id: string;
          created_at?: string;
          id?: never;
          requester_id?: string;
          responded_at?: string | null;
          status?: Database["public"]["Enums"]["friend_request_status"];
        };
        Update: {
          addressee_id?: string;
          created_at?: string;
          id?: never;
          requester_id?: string;
          responded_at?: string | null;
          status?: Database["public"]["Enums"]["friend_request_status"];
        };
        Relationships: [
          {
            foreignKeyName: "friend_requests_addressee_id_fkey";
            columns: ["addressee_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "friend_requests_requester_id_fkey";
            columns: ["requester_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      legal_documents: {
        Row: {
          body_md: string;
          created_at: string;
          id: number;
          kind: string;
          published_at: string | null;
          title: string;
          version: string;
        };
        ComputedFields: never;
        Insert: {
          body_md: string;
          created_at?: string;
          id?: never;
          kind: string;
          published_at?: string | null;
          title: string;
          version: string;
        };
        Update: {
          body_md?: string;
          created_at?: string;
          id?: never;
          kind?: string;
          published_at?: string | null;
          title?: string;
          version?: string;
        };
        Relationships: [];
      };
      login_streaks: {
        Row: {
          current_streak: number;
          last_active_on: string | null;
          longest_streak: number;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          current_streak?: number;
          last_active_on?: string | null;
          longest_streak?: number;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          current_streak?: number;
          last_active_on?: string | null;
          longest_streak?: number;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "login_streaks_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: true;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      muscle_groups: {
        Row: {
          code: string;
          name_cs: string;
          sort: number;
        };
        ComputedFields: never;
        Insert: {
          code: string;
          name_cs: string;
          sort: number;
        };
        Update: {
          code?: string;
          name_cs?: string;
          sort?: number;
        };
        Relationships: [];
      };
      nutrients: {
        Row: {
          category: string;
          code: string;
          grams_factor: number;
          name_cs: string;
          parent_code: string | null;
          reference_intake: number | null;
          sort: number;
          unit: string;
        };
        ComputedFields: never;
        Insert: {
          category: string;
          code: string;
          grams_factor?: number;
          name_cs: string;
          parent_code?: string | null;
          reference_intake?: number | null;
          sort: number;
          unit: string;
        };
        Update: {
          category?: string;
          code?: string;
          grams_factor?: number;
          name_cs?: string;
          parent_code?: string | null;
          reference_intake?: number | null;
          sort?: number;
          unit?: string;
        };
        Relationships: [
          {
            foreignKeyName: "nutrients_parent_code_fkey";
            columns: ["parent_code"];
            isOneToOne: false;
            referencedRelation: "nutrients";
            referencedColumns: ["code"];
          },
        ];
      };
      nutrition_targets: {
        Row: {
          carbs_g: number;
          created_at: string;
          effective_from: string;
          energy_kcal: number;
          fat_g: number;
          fiber_g: number | null;
          id: number;
          protein_g: number;
          salt_g: number | null;
          saturated_fat_g: number | null;
          source: Database["public"]["Enums"]["target_source"];
          sugars_g: number | null;
          updated_at: string;
          user_id: string;
          water_ml: number;
        };
        ComputedFields: never;
        Insert: {
          carbs_g: number;
          created_at?: string;
          effective_from?: string;
          energy_kcal: number;
          fat_g: number;
          fiber_g?: number | null;
          id?: never;
          protein_g: number;
          salt_g?: number | null;
          saturated_fat_g?: number | null;
          source?: Database["public"]["Enums"]["target_source"];
          sugars_g?: number | null;
          updated_at?: string;
          user_id?: string;
          water_ml?: number;
        };
        Update: {
          carbs_g?: number;
          created_at?: string;
          effective_from?: string;
          energy_kcal?: number;
          fat_g?: number;
          fiber_g?: number | null;
          id?: never;
          protein_g?: number;
          salt_g?: number | null;
          saturated_fat_g?: number | null;
          source?: Database["public"]["Enums"]["target_source"];
          sugars_g?: number | null;
          updated_at?: string;
          user_id?: string;
          water_ml?: number;
        };
        Relationships: [
          {
            foreignKeyName: "nutrition_targets_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      profile_details: {
        Row: {
          activity_level: Database["public"]["Enums"]["activity_level"] | null;
          age_recorded_on: string | null;
          age_years: number | null;
          allow_friend_requests: boolean;
          country_code: string;
          created_at: string;
          default_recovery_hours: number;
          goals: Database["public"]["Enums"]["user_goal"][];
          height_cm: number | null;
          meal_planning: Database["public"]["Enums"]["meal_planning_frequency"] | null;
          onboarding_completed_at: string | null;
          personalization_consent: boolean;
          personalization_consented_at: string | null;
          privacy_version: string | null;
          referral_code: string | null;
          referred_by: string | null;
          sex: Database["public"]["Enums"]["sex"] | null;
          terms_accepted_at: string | null;
          terms_version: string | null;
          timezone: string;
          updated_at: string;
          user_id: string;
          water_glass_ml: number;
        };
        ComputedFields: never;
        Insert: {
          activity_level?: Database["public"]["Enums"]["activity_level"] | null;
          age_recorded_on?: string | null;
          age_years?: number | null;
          allow_friend_requests?: boolean;
          country_code?: string;
          created_at?: string;
          default_recovery_hours?: number;
          goals?: Database["public"]["Enums"]["user_goal"][];
          height_cm?: number | null;
          meal_planning?: Database["public"]["Enums"]["meal_planning_frequency"] | null;
          onboarding_completed_at?: string | null;
          personalization_consent?: boolean;
          personalization_consented_at?: string | null;
          privacy_version?: string | null;
          referral_code?: string | null;
          referred_by?: string | null;
          sex?: Database["public"]["Enums"]["sex"] | null;
          terms_accepted_at?: string | null;
          terms_version?: string | null;
          timezone?: string;
          updated_at?: string;
          user_id: string;
          water_glass_ml?: number;
        };
        Update: {
          activity_level?: Database["public"]["Enums"]["activity_level"] | null;
          age_recorded_on?: string | null;
          age_years?: number | null;
          allow_friend_requests?: boolean;
          country_code?: string;
          created_at?: string;
          default_recovery_hours?: number;
          goals?: Database["public"]["Enums"]["user_goal"][];
          height_cm?: number | null;
          meal_planning?: Database["public"]["Enums"]["meal_planning_frequency"] | null;
          onboarding_completed_at?: string | null;
          personalization_consent?: boolean;
          personalization_consented_at?: string | null;
          privacy_version?: string | null;
          referral_code?: string | null;
          referred_by?: string | null;
          sex?: Database["public"]["Enums"]["sex"] | null;
          terms_accepted_at?: string | null;
          terms_version?: string | null;
          timezone?: string;
          updated_at?: string;
          user_id?: string;
          water_glass_ml?: number;
        };
        Relationships: [
          {
            foreignKeyName: "profile_details_referred_by_fkey";
            columns: ["referred_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "profile_details_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: true;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      profiles: {
        Row: {
          avatar_url: string | null;
          created_at: string;
          display_name: string;
          id: string;
          invite_code: string;
          updated_at: string;
          username: string;
        };
        ComputedFields: never;
        Insert: {
          avatar_url?: string | null;
          created_at?: string;
          display_name?: string;
          id: string;
          invite_code?: string;
          updated_at?: string;
          username: string;
        };
        Update: {
          avatar_url?: string | null;
          created_at?: string;
          display_name?: string;
          id?: string;
          invite_code?: string;
          updated_at?: string;
          username?: string;
        };
        Relationships: [];
      };
      push_subscriptions: {
        Row: {
          auth_secret: string | null;
          created_at: string;
          endpoint: string;
          id: number;
          last_seen_at: string;
          p256dh: string | null;
          platform: Database["public"]["Enums"]["push_platform"];
          user_agent: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          auth_secret?: string | null;
          created_at?: string;
          endpoint: string;
          id?: never;
          last_seen_at?: string;
          p256dh?: string | null;
          platform: Database["public"]["Enums"]["push_platform"];
          user_agent?: string | null;
          user_id?: string;
        };
        Update: {
          auth_secret?: string | null;
          created_at?: string;
          endpoint?: string;
          id?: never;
          last_seen_at?: string;
          p256dh?: string | null;
          platform?: Database["public"]["Enums"]["push_platform"];
          user_agent?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "push_subscriptions_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      recipes: {
        Row: {
          client_request_id: string;
          created_at: string;
          id: number;
          ingredients: NonNullable<Json>;
          instructions: string | null;
          name: string;
          nutrients_per_serving: Json | null;
          photo_data: string | null;
          servings: number;
          source_url: string | null;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          client_request_id: string;
          created_at?: string;
          id?: never;
          ingredients: NonNullable<Json>;
          instructions?: string | null;
          name: string;
          nutrients_per_serving?: never;
          photo_data?: string | null;
          servings: number;
          source_url?: string | null;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          client_request_id?: string;
          created_at?: string;
          id?: never;
          ingredients?: NonNullable<Json>;
          instructions?: string | null;
          name?: string;
          nutrients_per_serving?: never;
          photo_data?: string | null;
          servings?: number;
          source_url?: string | null;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "recipes_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      referral_codes: {
        Row: {
          active: boolean;
          code: string;
          created_at: string;
          description: string | null;
          max_uses: number | null;
          uses: number;
        };
        ComputedFields: never;
        Insert: {
          active?: boolean;
          code: string;
          created_at?: string;
          description?: string | null;
          max_uses?: number | null;
          uses?: number;
        };
        Update: {
          active?: boolean;
          code?: string;
          created_at?: string;
          description?: string | null;
          max_uses?: number | null;
          uses?: number;
        };
        Relationships: [];
      };
      reminders: {
        Row: {
          created_at: string;
          enabled: boolean;
          id: number;
          interval_minutes: number | null;
          kind: Database["public"]["Enums"]["reminder_kind"];
          last_sent_at: string | null;
          meal: Database["public"]["Enums"]["meal_type"] | null;
          times: string[];
          updated_at: string;
          user_id: string;
          weekdays: number[];
          window_end: string | null;
          window_start: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          enabled?: boolean;
          id?: never;
          interval_minutes?: number | null;
          kind: Database["public"]["Enums"]["reminder_kind"];
          last_sent_at?: string | null;
          meal?: Database["public"]["Enums"]["meal_type"] | null;
          times?: string[];
          updated_at?: string;
          user_id?: string;
          weekdays?: number[];
          window_end?: string | null;
          window_start?: string | null;
        };
        Update: {
          created_at?: string;
          enabled?: boolean;
          id?: never;
          interval_minutes?: number | null;
          kind?: Database["public"]["Enums"]["reminder_kind"];
          last_sent_at?: string | null;
          meal?: Database["public"]["Enums"]["meal_type"] | null;
          times?: string[];
          updated_at?: string;
          user_id?: string;
          weekdays?: number[];
          window_end?: string | null;
          window_start?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "reminders_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      saved_meal_items: {
        Row: {
          created_at: string;
          food_id: number;
          id: number;
          portion_id: number | null;
          position: number;
          quantity: number;
          saved_meal_id: number;
          servings: number;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          food_id: number;
          id?: never;
          portion_id?: number | null;
          position?: number;
          quantity: number;
          saved_meal_id: number;
          servings?: number;
          user_id?: string;
        };
        Update: {
          created_at?: string;
          food_id?: number;
          id?: never;
          portion_id?: number | null;
          position?: number;
          quantity?: number;
          saved_meal_id?: number;
          servings?: number;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "saved_meal_items_food_id_fkey";
            columns: ["food_id"];
            isOneToOne: false;
            referencedRelation: "foods";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "saved_meal_items_meal_fkey";
            columns: ["saved_meal_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "saved_meal_totals";
            referencedColumns: ["saved_meal_id", "user_id"];
          },
          {
            foreignKeyName: "saved_meal_items_meal_fkey";
            columns: ["saved_meal_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "saved_meals";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "saved_meal_items_portion_id_fkey";
            columns: ["portion_id"];
            isOneToOne: false;
            referencedRelation: "food_portions";
            referencedColumns: ["id"];
          },
        ];
      };
      saved_meals: {
        Row: {
          client_request_id: string | null;
          created_at: string;
          id: number;
          last_logged_at: string | null;
          name: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          client_request_id?: string | null;
          created_at?: string;
          id?: never;
          last_logged_at?: string | null;
          name: string;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          client_request_id?: string | null;
          created_at?: string;
          id?: never;
          last_logged_at?: string | null;
          name?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "saved_meals_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      sharing_settings: {
        Row: {
          share_achievements: boolean;
          share_energy: boolean;
          share_macros: boolean;
          share_streak: boolean;
          share_weight: boolean;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          share_achievements?: boolean;
          share_energy?: boolean;
          share_macros?: boolean;
          share_streak?: boolean;
          share_weight?: boolean;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          share_achievements?: boolean;
          share_energy?: boolean;
          share_macros?: boolean;
          share_streak?: boolean;
          share_weight?: boolean;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "sharing_settings_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: true;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      shipping_addresses: {
        Row: {
          city: string;
          country_code: string;
          created_at: string;
          email: string;
          full_name: string;
          id: number;
          is_default: boolean;
          phone: string | null;
          postal_code: string;
          street: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          city: string;
          country_code?: string;
          created_at?: string;
          email: string;
          full_name: string;
          id?: never;
          is_default?: boolean;
          phone?: string | null;
          postal_code: string;
          street: string;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          city?: string;
          country_code?: string;
          created_at?: string;
          email?: string;
          full_name?: string;
          id?: never;
          is_default?: boolean;
          phone?: string | null;
          postal_code?: string;
          street?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "shipping_addresses_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      shop_cart_items: {
        Row: {
          created_at: string;
          id: number;
          quantity: number;
          updated_at: string;
          user_id: string;
          variant_id: number;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: never;
          quantity?: number;
          updated_at?: string;
          user_id?: string;
          variant_id: number;
        };
        Update: {
          created_at?: string;
          id?: never;
          quantity?: number;
          updated_at?: string;
          user_id?: string;
          variant_id?: number;
        };
        Relationships: [
          {
            foreignKeyName: "shop_cart_items_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "shop_cart_items_variant_id_fkey";
            columns: ["variant_id"];
            isOneToOne: false;
            referencedRelation: "shop_product_variants";
            referencedColumns: ["id"];
          },
        ];
      };
      shop_collections: {
        Row: {
          active: boolean;
          description: string | null;
          name: string;
          slug: string;
          sort: number;
        };
        ComputedFields: never;
        Insert: {
          active?: boolean;
          description?: string | null;
          name: string;
          slug: string;
          sort?: number;
        };
        Update: {
          active?: boolean;
          description?: string | null;
          name?: string;
          slug?: string;
          sort?: number;
        };
        Relationships: [];
      };
      shop_colors: {
        Row: {
          code: string;
          label: string;
          swatch: string;
        };
        ComputedFields: never;
        Insert: {
          code: string;
          label: string;
          swatch: string;
        };
        Update: {
          code?: string;
          label?: string;
          swatch?: string;
        };
        Relationships: [];
      };
      shop_complaints: {
        Row: {
          client_request_id: string | null;
          complaint_number: string;
          contact_email: string;
          created_at: string;
          custom_request: string | null;
          description: string;
          id: number;
          order_id: number;
          order_item_id: number;
          photo_paths: string[];
          requested_resolution: Database["public"]["Enums"]["shop_complaint_resolution"];
          resolution_note: string | null;
          resolved_at: string | null;
          status: Database["public"]["Enums"]["shop_complaint_status"];
          user_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          client_request_id?: string | null;
          complaint_number: string;
          contact_email: string;
          created_at?: string;
          custom_request?: string | null;
          description: string;
          id?: never;
          order_id: number;
          order_item_id: number;
          photo_paths?: string[];
          requested_resolution: Database["public"]["Enums"]["shop_complaint_resolution"];
          resolution_note?: string | null;
          resolved_at?: string | null;
          status?: Database["public"]["Enums"]["shop_complaint_status"];
          user_id?: string | null;
        };
        Update: {
          client_request_id?: string | null;
          complaint_number?: string;
          contact_email?: string;
          created_at?: string;
          custom_request?: string | null;
          description?: string;
          id?: never;
          order_id?: number;
          order_item_id?: number;
          photo_paths?: string[];
          requested_resolution?: Database["public"]["Enums"]["shop_complaint_resolution"];
          resolution_note?: string | null;
          resolved_at?: string | null;
          status?: Database["public"]["Enums"]["shop_complaint_status"];
          user_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "shop_complaints_order_id_fkey";
            columns: ["order_id"];
            isOneToOne: false;
            referencedRelation: "shop_orders";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "shop_complaints_order_item_id_fkey";
            columns: ["order_item_id"];
            isOneToOne: false;
            referencedRelation: "shop_order_items";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "shop_complaints_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      shop_order_items: {
        Row: {
          color_label: string;
          id: number;
          line_total_czk: number | null;
          order_id: number;
          product_name: string;
          product_slug: string;
          quantity: number;
          size: string;
          unit_price_czk: number;
          variant_id: number | null;
        };
        ComputedFields: never;
        Insert: {
          color_label: string;
          id?: never;
          line_total_czk?: never;
          order_id: number;
          product_name: string;
          product_slug: string;
          quantity: number;
          size: string;
          unit_price_czk: number;
          variant_id?: number | null;
        };
        Update: {
          color_label?: string;
          id?: never;
          line_total_czk?: never;
          order_id?: number;
          product_name?: string;
          product_slug?: string;
          quantity?: number;
          size?: string;
          unit_price_czk?: number;
          variant_id?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: "shop_order_items_order_id_fkey";
            columns: ["order_id"];
            isOneToOne: false;
            referencedRelation: "shop_orders";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "shop_order_items_variant_id_fkey";
            columns: ["variant_id"];
            isOneToOne: false;
            referencedRelation: "shop_product_variants";
            referencedColumns: ["id"];
          },
        ];
      };
      shop_order_status_history: {
        Row: {
          created_at: string;
          id: number;
          note: string | null;
          order_id: number;
          status: Database["public"]["Enums"]["shop_order_status"];
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: never;
          note?: string | null;
          order_id: number;
          status: Database["public"]["Enums"]["shop_order_status"];
        };
        Update: {
          created_at?: string;
          id?: never;
          note?: string | null;
          order_id?: number;
          status?: Database["public"]["Enums"]["shop_order_status"];
        };
        Relationships: [
          {
            foreignKeyName: "shop_order_status_history_order_id_fkey";
            columns: ["order_id"];
            isOneToOne: false;
            referencedRelation: "shop_orders";
            referencedColumns: ["id"];
          },
        ];
      };
      shop_orders: {
        Row: {
          cancelled_at: string | null;
          carrier: string | null;
          city: string;
          client_request_id: string | null;
          contact_email: string;
          contact_name: string;
          contact_phone: string | null;
          country_code: string;
          delivered_at: string | null;
          estimated_delivery_from: string | null;
          estimated_delivery_to: string | null;
          id: number;
          items_total_czk: number;
          note: string | null;
          order_number: string;
          payment_fee_czk: number;
          payment_method: string;
          placed_at: string;
          postal_code: string;
          shipped_at: string | null;
          shipping_czk: number;
          shipping_method: string;
          status: Database["public"]["Enums"]["shop_order_status"];
          street: string;
          total_czk: number;
          tracking_number: string | null;
          tracking_url: string | null;
          updated_at: string;
          user_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          cancelled_at?: string | null;
          carrier?: string | null;
          city: string;
          client_request_id?: string | null;
          contact_email: string;
          contact_name: string;
          contact_phone?: string | null;
          country_code: string;
          delivered_at?: string | null;
          estimated_delivery_from?: string | null;
          estimated_delivery_to?: string | null;
          id?: never;
          items_total_czk: number;
          note?: string | null;
          order_number: string;
          payment_fee_czk?: number;
          payment_method: string;
          placed_at?: string;
          postal_code: string;
          shipped_at?: string | null;
          shipping_czk: number;
          shipping_method: string;
          status?: Database["public"]["Enums"]["shop_order_status"];
          street: string;
          total_czk: number;
          tracking_number?: string | null;
          tracking_url?: string | null;
          updated_at?: string;
          user_id?: string | null;
        };
        Update: {
          cancelled_at?: string | null;
          carrier?: string | null;
          city?: string;
          client_request_id?: string | null;
          contact_email?: string;
          contact_name?: string;
          contact_phone?: string | null;
          country_code?: string;
          delivered_at?: string | null;
          estimated_delivery_from?: string | null;
          estimated_delivery_to?: string | null;
          id?: never;
          items_total_czk?: number;
          note?: string | null;
          order_number?: string;
          payment_fee_czk?: number;
          payment_method?: string;
          placed_at?: string;
          postal_code?: string;
          shipped_at?: string | null;
          shipping_czk?: number;
          shipping_method?: string;
          status?: Database["public"]["Enums"]["shop_order_status"];
          street?: string;
          total_czk?: number;
          tracking_number?: string | null;
          tracking_url?: string | null;
          updated_at?: string;
          user_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "shop_orders_payment_method_fkey";
            columns: ["payment_method"];
            isOneToOne: false;
            referencedRelation: "shop_payment_methods";
            referencedColumns: ["code"];
          },
          {
            foreignKeyName: "shop_orders_shipping_method_fkey";
            columns: ["shipping_method"];
            isOneToOne: false;
            referencedRelation: "shop_shipping_methods";
            referencedColumns: ["code"];
          },
          {
            foreignKeyName: "shop_orders_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      shop_payment_methods: {
        Row: {
          active: boolean;
          code: string;
          fee_czk: number;
          name: string;
          sort: number;
        };
        ComputedFields: never;
        Insert: {
          active?: boolean;
          code: string;
          fee_czk?: number;
          name: string;
          sort?: number;
        };
        Update: {
          active?: boolean;
          code?: string;
          fee_czk?: number;
          name?: string;
          sort?: number;
        };
        Relationships: [];
      };
      shop_product_collections: {
        Row: {
          collection_slug: string;
          product_id: number;
          sort: number;
        };
        ComputedFields: never;
        Insert: {
          collection_slug: string;
          product_id: number;
          sort?: number;
        };
        Update: {
          collection_slug?: string;
          product_id?: number;
          sort?: number;
        };
        Relationships: [
          {
            foreignKeyName: "shop_product_collections_collection_slug_fkey";
            columns: ["collection_slug"];
            isOneToOne: false;
            referencedRelation: "shop_collections";
            referencedColumns: ["slug"];
          },
          {
            foreignKeyName: "shop_product_collections_product_id_fkey";
            columns: ["product_id"];
            isOneToOne: false;
            referencedRelation: "shop_catalog";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "shop_product_collections_product_id_fkey";
            columns: ["product_id"];
            isOneToOne: false;
            referencedRelation: "shop_products";
            referencedColumns: ["id"];
          },
        ];
      };
      shop_product_colors: {
        Row: {
          color_code: string;
          figma_node_id: string | null;
          image_path: string | null;
          is_default: boolean;
          product_id: number;
          sort: number;
        };
        ComputedFields: never;
        Insert: {
          color_code: string;
          figma_node_id?: string | null;
          image_path?: string | null;
          is_default?: boolean;
          product_id: number;
          sort?: number;
        };
        Update: {
          color_code?: string;
          figma_node_id?: string | null;
          image_path?: string | null;
          is_default?: boolean;
          product_id?: number;
          sort?: number;
        };
        Relationships: [
          {
            foreignKeyName: "shop_product_colors_color_code_fkey";
            columns: ["color_code"];
            isOneToOne: false;
            referencedRelation: "shop_colors";
            referencedColumns: ["code"];
          },
          {
            foreignKeyName: "shop_product_colors_product_id_fkey";
            columns: ["product_id"];
            isOneToOne: false;
            referencedRelation: "shop_catalog";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "shop_product_colors_product_id_fkey";
            columns: ["product_id"];
            isOneToOne: false;
            referencedRelation: "shop_products";
            referencedColumns: ["id"];
          },
        ];
      };
      shop_product_variants: {
        Row: {
          active: boolean;
          color_code: string;
          id: number;
          price_czk: number | null;
          product_id: number;
          size: string;
          sku: string;
          stock: number | null;
        };
        ComputedFields: never;
        Insert: {
          active?: boolean;
          color_code: string;
          id?: never;
          price_czk?: number | null;
          product_id: number;
          size: string;
          sku: string;
          stock?: number | null;
        };
        Update: {
          active?: boolean;
          color_code?: string;
          id?: never;
          price_czk?: number | null;
          product_id?: number;
          size?: string;
          sku?: string;
          stock?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: "shop_product_variants_color_fkey";
            columns: ["product_id", "color_code"];
            isOneToOne: false;
            referencedRelation: "shop_product_colors";
            referencedColumns: ["product_id", "color_code"];
          },
        ];
      };
      shop_products: {
        Row: {
          active: boolean;
          care_instructions: string | null;
          created_at: string;
          description: string | null;
          fit: string | null;
          id: number;
          manufacturer: string | null;
          material_composition: string | null;
          name: string;
          price_czk: number;
          product_identifier: string | null;
          slug: string;
          sort: number;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          active?: boolean;
          care_instructions?: string | null;
          created_at?: string;
          description?: string | null;
          fit?: string | null;
          id?: never;
          manufacturer?: string | null;
          material_composition?: string | null;
          name: string;
          price_czk: number;
          product_identifier?: string | null;
          slug: string;
          sort?: number;
          updated_at?: string;
        };
        Update: {
          active?: boolean;
          care_instructions?: string | null;
          created_at?: string;
          description?: string | null;
          fit?: string | null;
          id?: never;
          manufacturer?: string | null;
          material_composition?: string | null;
          name?: string;
          price_czk?: number;
          product_identifier?: string | null;
          slug?: string;
          sort?: number;
          updated_at?: string;
        };
        Relationships: [];
      };
      shop_settings: {
        Row: {
          company_id: string | null;
          id: boolean;
          returns_address: string | null;
          sales_enabled: boolean;
          seller_name: string | null;
          support_email: string | null;
          support_phone: string | null;
          updated_at: string;
          vat_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          company_id?: string | null;
          id?: boolean;
          returns_address?: string | null;
          sales_enabled?: boolean;
          seller_name?: string | null;
          support_email?: string | null;
          support_phone?: string | null;
          updated_at?: string;
          vat_id?: string | null;
        };
        Update: {
          company_id?: string | null;
          id?: boolean;
          returns_address?: string | null;
          sales_enabled?: boolean;
          seller_name?: string | null;
          support_email?: string | null;
          support_phone?: string | null;
          updated_at?: string;
          vat_id?: string | null;
        };
        Relationships: [];
      };
      shop_shipping_methods: {
        Row: {
          active: boolean;
          code: string;
          delivery_days_max: number;
          delivery_days_min: number;
          free_from_czk: number | null;
          name: string;
          price_czk: number;
          sort: number;
        };
        ComputedFields: never;
        Insert: {
          active?: boolean;
          code: string;
          delivery_days_max?: number;
          delivery_days_min?: number;
          free_from_czk?: number | null;
          name: string;
          price_czk: number;
          sort?: number;
        };
        Update: {
          active?: boolean;
          code?: string;
          delivery_days_max?: number;
          delivery_days_min?: number;
          free_from_czk?: number | null;
          name?: string;
          price_czk?: number;
          sort?: number;
        };
        Relationships: [];
      };
      shop_withdrawal_items: {
        Row: {
          order_item_id: number;
          quantity: number;
          withdrawal_id: number;
        };
        ComputedFields: never;
        Insert: {
          order_item_id: number;
          quantity: number;
          withdrawal_id: number;
        };
        Update: {
          order_item_id?: number;
          quantity?: number;
          withdrawal_id?: number;
        };
        Relationships: [
          {
            foreignKeyName: "shop_withdrawal_items_order_item_id_fkey";
            columns: ["order_item_id"];
            isOneToOne: false;
            referencedRelation: "shop_order_items";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "shop_withdrawal_items_withdrawal_id_fkey";
            columns: ["withdrawal_id"];
            isOneToOne: false;
            referencedRelation: "shop_withdrawals";
            referencedColumns: ["id"];
          },
        ];
      };
      shop_withdrawals: {
        Row: {
          bank_account: string | null;
          client_request_id: string | null;
          contact_email: string;
          created_at: string;
          id: number;
          order_id: number;
          reason: string | null;
          refund_czk: number | null;
          resolved_at: string | null;
          status: Database["public"]["Enums"]["shop_withdrawal_status"];
          user_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          bank_account?: string | null;
          client_request_id?: string | null;
          contact_email: string;
          created_at?: string;
          id?: never;
          order_id: number;
          reason?: string | null;
          refund_czk?: number | null;
          resolved_at?: string | null;
          status?: Database["public"]["Enums"]["shop_withdrawal_status"];
          user_id?: string | null;
        };
        Update: {
          bank_account?: string | null;
          client_request_id?: string | null;
          contact_email?: string;
          created_at?: string;
          id?: never;
          order_id?: number;
          reason?: string | null;
          refund_czk?: number | null;
          resolved_at?: string | null;
          status?: Database["public"]["Enums"]["shop_withdrawal_status"];
          user_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "shop_withdrawals_order_id_fkey";
            columns: ["order_id"];
            isOneToOne: false;
            referencedRelation: "shop_orders";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "shop_withdrawals_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      water_entries: {
        Row: {
          amount_ml: number;
          created_at: string;
          id: number;
          logged_on: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          amount_ml: number;
          created_at?: string;
          id?: never;
          logged_on: string;
          user_id?: string;
        };
        Update: {
          amount_ml?: number;
          created_at?: string;
          id?: never;
          logged_on?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "water_entries_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      weight_entries: {
        Row: {
          client_request_id: string | null;
          created_at: string;
          id: number;
          measured_at: string;
          measured_on: string;
          note: string | null;
          user_id: string;
          weight_kg: number;
        };
        ComputedFields: never;
        Insert: {
          client_request_id?: string | null;
          created_at?: string;
          id?: never;
          measured_at?: string;
          measured_on: string;
          note?: string | null;
          user_id?: string;
          weight_kg: number;
        };
        Update: {
          client_request_id?: string | null;
          created_at?: string;
          id?: never;
          measured_at?: string;
          measured_on?: string;
          note?: string | null;
          user_id?: string;
          weight_kg?: number;
        };
        Relationships: [
          {
            foreignKeyName: "weight_entries_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      workout_cardio_entries: {
        Row: {
          avg_heart_rate: number | null;
          completed_at: string;
          distance_km: number | null;
          duration_seconds: number;
          energy_kcal: number;
          energy_method: string;
          exercise_id: number | null;
          id: number;
          incline_pct: number | null;
          level: number | null;
          performed_on: string;
          session_exercise_id: number;
          speed_kmh: number | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          avg_heart_rate?: number | null;
          completed_at?: string;
          distance_km?: number | null;
          duration_seconds: number;
          energy_kcal: number;
          energy_method: string;
          exercise_id?: number | null;
          id?: never;
          incline_pct?: number | null;
          level?: number | null;
          performed_on: string;
          session_exercise_id: number;
          speed_kmh?: number | null;
          user_id?: string;
        };
        Update: {
          avg_heart_rate?: number | null;
          completed_at?: string;
          distance_km?: number | null;
          duration_seconds?: number;
          energy_kcal?: number;
          energy_method?: string;
          exercise_id?: number | null;
          id?: never;
          incline_pct?: number | null;
          level?: number | null;
          performed_on?: string;
          session_exercise_id?: number;
          speed_kmh?: number | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "workout_cardio_entries_exercise_id_fkey";
            columns: ["exercise_id"];
            isOneToOne: false;
            referencedRelation: "exercises";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "workout_cardio_entries_session_exercise_fkey";
            columns: ["session_exercise_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "workout_session_exercises";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      workout_exercises: {
        Row: {
          cardio_mode: string | null;
          created_at: string;
          exercise_id: number;
          id: number;
          position: number;
          rest_seconds: number;
          sets: number;
          target_duration_seconds: number | null;
          target_incline_pct: number | null;
          target_level: number | null;
          target_load_kg: number | null;
          target_reps: number | null;
          target_speed_kmh: number | null;
          user_id: string;
          workout_id: number;
        };
        ComputedFields: never;
        Insert: {
          cardio_mode?: string | null;
          created_at?: string;
          exercise_id: number;
          id?: never;
          position?: number;
          rest_seconds?: number;
          sets?: number;
          target_duration_seconds?: number | null;
          target_incline_pct?: number | null;
          target_level?: number | null;
          target_load_kg?: number | null;
          target_reps?: number | null;
          target_speed_kmh?: number | null;
          user_id?: string;
          workout_id: number;
        };
        Update: {
          cardio_mode?: string | null;
          created_at?: string;
          exercise_id?: number;
          id?: never;
          position?: number;
          rest_seconds?: number;
          sets?: number;
          target_duration_seconds?: number | null;
          target_incline_pct?: number | null;
          target_level?: number | null;
          target_load_kg?: number | null;
          target_reps?: number | null;
          target_speed_kmh?: number | null;
          user_id?: string;
          workout_id?: number;
        };
        Relationships: [
          {
            foreignKeyName: "workout_exercises_exercise_id_fkey";
            columns: ["exercise_id"];
            isOneToOne: false;
            referencedRelation: "exercises";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "workout_exercises_workout_fkey";
            columns: ["workout_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "workouts";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      workout_session_exercises: {
        Row: {
          cardio_mode: string | null;
          cardio_type: string | null;
          completed_at: string | null;
          exercise_id: number | null;
          id: number;
          kind: string;
          name: string;
          planned_sets: number;
          position: number;
          rest_seconds: number;
          session_id: number;
          skipped: boolean;
          target_duration_seconds: number | null;
          target_incline_pct: number | null;
          target_level: number | null;
          target_reps: number | null;
          target_speed_kmh: number | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          cardio_mode?: string | null;
          cardio_type?: string | null;
          completed_at?: string | null;
          exercise_id?: number | null;
          id?: never;
          kind?: string;
          name: string;
          planned_sets?: number;
          position?: number;
          rest_seconds?: number;
          session_id: number;
          skipped?: boolean;
          target_duration_seconds?: number | null;
          target_incline_pct?: number | null;
          target_level?: number | null;
          target_reps?: number | null;
          target_speed_kmh?: number | null;
          user_id?: string;
        };
        Update: {
          cardio_mode?: string | null;
          cardio_type?: string | null;
          completed_at?: string | null;
          exercise_id?: number | null;
          id?: never;
          kind?: string;
          name?: string;
          planned_sets?: number;
          position?: number;
          rest_seconds?: number;
          session_id?: number;
          skipped?: boolean;
          target_duration_seconds?: number | null;
          target_incline_pct?: number | null;
          target_level?: number | null;
          target_reps?: number | null;
          target_speed_kmh?: number | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "workout_session_exercises_exercise_id_fkey";
            columns: ["exercise_id"];
            isOneToOne: false;
            referencedRelation: "exercises";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "workout_session_exercises_session_fkey";
            columns: ["session_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "workout_sessions";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      workout_sessions: {
        Row: {
          body_weight_kg: number | null;
          created_at: string;
          duration_seconds: number | null;
          ended_at: string | null;
          energy_kcal: number | null;
          id: number;
          name: string;
          paused_at: string | null;
          paused_seconds: number;
          performed_on: string;
          started_at: string;
          status: Database["public"]["Enums"]["workout_session_status"];
          user_id: string;
          workout_id: number | null;
        };
        ComputedFields: never;
        Insert: {
          body_weight_kg?: number | null;
          created_at?: string;
          duration_seconds?: number | null;
          ended_at?: string | null;
          energy_kcal?: number | null;
          id?: never;
          name: string;
          paused_at?: string | null;
          paused_seconds?: number;
          performed_on: string;
          started_at?: string;
          status?: Database["public"]["Enums"]["workout_session_status"];
          user_id?: string;
          workout_id?: number | null;
        };
        Update: {
          body_weight_kg?: number | null;
          created_at?: string;
          duration_seconds?: number | null;
          ended_at?: string | null;
          energy_kcal?: number | null;
          id?: never;
          name?: string;
          paused_at?: string | null;
          paused_seconds?: number;
          performed_on?: string;
          started_at?: string;
          status?: Database["public"]["Enums"]["workout_session_status"];
          user_id?: string;
          workout_id?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: "workout_sessions_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "workout_sessions_workout_fkey";
            columns: ["workout_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "workouts";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      workout_sets: {
        Row: {
          completed_at: string;
          e1rm_kg: number | null;
          exercise_id: number | null;
          id: number;
          load_kg: number;
          performed_on: string;
          reps: number;
          session_exercise_id: number;
          set_number: number;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          completed_at?: string;
          e1rm_kg?: never;
          exercise_id?: number | null;
          id?: never;
          load_kg?: number;
          performed_on: string;
          reps: number;
          session_exercise_id: number;
          set_number: number;
          user_id?: string;
        };
        Update: {
          completed_at?: string;
          e1rm_kg?: never;
          exercise_id?: number | null;
          id?: never;
          load_kg?: number;
          performed_on?: string;
          reps?: number;
          session_exercise_id?: number;
          set_number?: number;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "workout_sets_exercise_id_fkey";
            columns: ["exercise_id"];
            isOneToOne: false;
            referencedRelation: "exercises";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "workout_sets_session_exercise_fkey";
            columns: ["session_exercise_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "workout_session_exercises";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      workouts: {
        Row: {
          archived_at: string | null;
          client_request_id: string | null;
          created_at: string;
          id: number;
          is_favorite: boolean;
          name: string;
          position: number;
          recovery_hours: number | null;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          archived_at?: string | null;
          client_request_id?: string | null;
          created_at?: string;
          id?: never;
          is_favorite?: boolean;
          name: string;
          position?: number;
          recovery_hours?: number | null;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          archived_at?: string | null;
          client_request_id?: string | null;
          created_at?: string;
          id?: never;
          is_favorite?: boolean;
          name?: string;
          position?: number;
          recovery_hours?: number | null;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "workouts_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      current_legal_documents: {
        Row: {
          body_md: string;
          id: number;
          kind: string;
          published_at: string | null;
          title: string;
          version: string;
        };
        ComputedFields: never;
        Relationships: [];
      };
      my_consents: {
        Row: {
          created_at: string;
          document_version: string | null;
          granted: boolean;
          kind: Database["public"]["Enums"]["consent_kind"];
          source: string;
        };
        ComputedFields: never;
        Relationships: [];
      };
      saved_meal_totals: {
        Row: {
          carbs_g: number | null;
          created_at: string;
          energy_kcal: number | null;
          fat_g: number | null;
          item_count: number | null;
          last_logged_at: string | null;
          name: string;
          nutrients: Json | null;
          protein_g: number | null;
          saved_meal_id: number;
          total_amount: number | null;
          user_id: string;
        };
        ComputedFields: never;
        Relationships: [
          {
            foreignKeyName: "saved_meals_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      shop_catalog: {
        Row: {
          care_instructions: string | null;
          collections: string[] | null;
          colors: Json | null;
          description: string | null;
          fit: string | null;
          id: number;
          manufacturer: string | null;
          material_composition: string | null;
          name: string;
          price_czk: number;
          product_identifier: string | null;
          slug: string;
          sort: number;
        };
        ComputedFields: never;
        Insert: {
          care_instructions?: string | null;
          collections?: never;
          colors?: never;
          description?: string | null;
          fit?: string | null;
          id?: number | null;
          manufacturer?: string | null;
          material_composition?: string | null;
          name?: string | null;
          price_czk?: number | null;
          product_identifier?: string | null;
          slug?: string | null;
          sort?: number | null;
        };
        Update: {
          care_instructions?: string | null;
          collections?: never;
          colors?: never;
          description?: string | null;
          fit?: string | null;
          id?: number | null;
          manufacturer?: string | null;
          material_composition?: string | null;
          name?: string | null;
          price_czk?: number | null;
          product_identifier?: string | null;
          slug?: string | null;
          sort?: number | null;
        };
        Relationships: [];
      };
    };
    Functions: {
      accept_current_legal_documents: { Args: { p_source?: string }; Returns: undefined };
      add_to_cart: { Args: { p_variant_id: number }; Returns: undefined };
      add_workout_post_comment: {
        Args: {
          p_body: string;
          p_parent_comment_id?: number;
          p_post_id: number;
          p_request_id: string;
        };
        Returns: Json;
      };
      apply_suggested_nutrition_targets: {
        Args: { p_effective_from?: string };
        Returns: {
          carbs_g: number;
          created_at: string;
          effective_from: string;
          energy_kcal: number;
          fat_g: number;
          fiber_g: number | null;
          id: number;
          protein_g: number;
          salt_g: number | null;
          saturated_fat_g: number | null;
          source: Database["public"]["Enums"]["target_source"];
          sugars_g: number | null;
          updated_at: string;
          user_id: string;
          water_ml: number;
        };
        SetofOptions: {
          from: "*";
          to: "nutrition_targets";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      cancel_friend_request: {
        Args: { p_request_id: number };
        Returns: {
          addressee_id: string;
          created_at: string;
          id: number;
          requester_id: string;
          responded_at: string | null;
          status: Database["public"]["Enums"]["friend_request_status"];
        };
        SetofOptions: {
          from: "*";
          to: "friend_requests";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      claim_due_reminders: {
        Args: { p_now?: string; p_window_minutes?: number };
        Returns: {
          body: string;
          kind: Database["public"]["Enums"]["reminder_kind"];
          meal: Database["public"]["Enums"]["meal_type"];
          reminder_id: number;
          subscriptions: Json;
          title: string;
          user_id: string;
        }[];
      };
      claim_email_outbox: {
        Args: { p_limit?: number };
        Returns: {
          attempts: number;
          id: number;
          kind: string;
          payload: Json;
          to_email: string;
          user_id: string;
        }[];
      };
      complete_email_outbox: { Args: { p_error?: string; p_id: number }; Returns: undefined };
      complete_onboarding: {
        Args: {
          p_effective_from: string;
          p_target?: Json;
          p_target_source?: Database["public"]["Enums"]["target_source"];
        };
        Returns: {
          activity_level: Database["public"]["Enums"]["activity_level"] | null;
          age_recorded_on: string | null;
          age_years: number | null;
          allow_friend_requests: boolean;
          country_code: string;
          created_at: string;
          default_recovery_hours: number;
          goals: Database["public"]["Enums"]["user_goal"][];
          height_cm: number | null;
          meal_planning: Database["public"]["Enums"]["meal_planning_frequency"] | null;
          onboarding_completed_at: string | null;
          personalization_consent: boolean;
          personalization_consented_at: string | null;
          privacy_version: string | null;
          referral_code: string | null;
          referred_by: string | null;
          sex: Database["public"]["Enums"]["sex"] | null;
          terms_accepted_at: string | null;
          terms_version: string | null;
          timezone: string;
          updated_at: string;
          user_id: string;
          water_glass_ml: number;
        };
        SetofOptions: {
          from: "*";
          to: "profile_details";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      complete_session_exercise: {
        Args: { p_session_exercise_id: number; p_skipped?: boolean };
        Returns: {
          cardio_mode: string | null;
          cardio_type: string | null;
          completed_at: string | null;
          exercise_id: number | null;
          id: number;
          kind: string;
          name: string;
          planned_sets: number;
          position: number;
          rest_seconds: number;
          session_id: number;
          skipped: boolean;
          target_duration_seconds: number | null;
          target_incline_pct: number | null;
          target_level: number | null;
          target_reps: number | null;
          target_speed_kmh: number | null;
          user_id: string;
        };
        SetofOptions: {
          from: "*";
          to: "workout_session_exercises";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      confirm_capture_draft: {
        Args: {
          p_day?: string;
          p_draft_id: string;
          p_items: Json;
          p_meal?: Database["public"]["Enums"]["meal_type"];
          p_name?: string;
        };
        Returns: Json;
      };
      copy_previous_diary_meal: {
        Args: {
          p_client_request_id: string;
          p_day: string;
          p_meal: Database["public"]["Enums"]["meal_type"];
          p_name: string;
        };
        Returns: number;
      };
      delete_my_account: { Args: { p_confirmation: string }; Returns: Json };
      delete_workout_post: { Args: { p_post_id: number }; Returns: undefined };
      export_my_data: { Args: Record<PropertyKey, never>; Returns: Json };
      find_coach: { Args: { p_username: string }; Returns: Json };
      finish_workout_session: {
        Args: { p_aborted?: boolean; p_session_id: number };
        Returns: Json;
      };
      get_active_workout_session: { Args: Record<PropertyKey, never>; Returns: Json };
      get_cart: { Args: { p_payment_method?: string; p_shipping_method?: string }; Returns: Json };
      get_coaching: { Args: Record<PropertyKey, never>; Returns: Json };
      get_coaching_day: { Args: { p_day: string; p_relationship_id: string }; Returns: Json };
      get_coaching_progress: { Args: { p_days: number; p_relationship_id: string }; Returns: Json };
      get_diary_calendar: {
        Args: { p_from: string; p_to: string };
        Returns: {
          day: string;
          energy_kcal: number;
          has_entries: boolean;
          water_ml: number;
          weight_kg: number;
        }[];
      };
      get_diary_day: { Args: { p_day?: string }; Returns: Json };
      get_exercise_e1rm_history: {
        Args: { p_exercise_id: number; p_from?: string; p_to?: string };
        Returns: {
          day: string;
          e1rm_kg: number;
          load_kg: number;
          reps: number;
          set_count: number;
        }[];
      };
      get_exercise_last_performance: {
        Args: { p_muscle_group?: string };
        Returns: {
          e1rm_kg: number;
          equipment: string;
          exercise_id: number;
          is_custom: boolean;
          is_favorite: boolean;
          last_performed_on: string;
          load_kg: number;
          muscle_group: string;
          name: string;
          reps: number;
        }[];
      };
      get_food_by_barcode: {
        Args: { p_barcode: string };
        Returns: {
          alcohol_vol_percent: number | null;
          barcode: string | null;
          base_unit: Database["public"]["Enums"]["base_unit"];
          brand: string | null;
          carbs_g: number | null;
          categories: string[];
          client_request_id: string | null;
          created_at: string;
          energy_kcal: number | null;
          fat_g: number | null;
          fiber_g: number | null;
          id: number;
          image_url: string | null;
          import_run_id: number | null;
          kind: Database["public"]["Enums"]["food_kind"];
          name: string;
          nutrients: NonNullable<Json>;
          nutrition_prepared: boolean;
          owner_id: string | null;
          popularity: number;
          protein_g: number | null;
          quantity_text: string | null;
          retired_at: string | null;
          salt_g: number | null;
          saturated_fat_g: number | null;
          search_text: string | null;
          source: Database["public"]["Enums"]["food_source"];
          source_ref: string | null;
          sugars_g: number | null;
          updated_at: string;
        }[];
        SetofOptions: {
          from: "*";
          to: "foods";
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      get_frequent_foods: {
        Args: { p_kind?: Database["public"]["Enums"]["food_kind"]; p_limit?: number };
        Returns: {
          base_unit: Database["public"]["Enums"]["base_unit"];
          brand: string;
          energy_kcal_per_100: number;
          food_id: number;
          kind: Database["public"]["Enums"]["food_kind"];
          last_energy_kcal: number;
          last_logged_at: string;
          last_portion_id: number;
          last_portion_label: string;
          last_quantity: number;
          last_servings: number;
          name: string;
          times_logged: number;
        }[];
      };
      get_friend_requests: { Args: Record<PropertyKey, never>; Returns: Json };
      get_friend_snapshot: { Args: { p_user_id: string }; Returns: Json };
      get_friends: { Args: Record<PropertyKey, never>; Returns: Json };
      get_my_account_files: {
        Args: Record<PropertyKey, never>;
        Returns: {
          bucket_id: string;
          name: string;
        }[];
      };
      get_my_achievements: {
        Args: Record<PropertyKey, never>;
        Returns: {
          achievement_id: string;
          milestones: number[];
          progress: number;
          tier: number;
        }[];
      };
      get_my_streak: { Args: Record<PropertyKey, never>; Returns: Json };
      get_nutrition_stats: {
        Args: { p_from: string; p_to: string };
        Returns: {
          breakfast_kcal: number;
          carbs_g: number;
          day: string;
          dinner_kcal: number;
          energy_kcal: number;
          entries: number;
          fat_g: number;
          incomplete_entries: number;
          lunch_kcal: number;
          protein_g: number;
          snack_kcal: number;
          target_carbs_g: number;
          target_fat_g: number;
          target_kcal: number;
          target_protein_g: number;
          target_water_ml: number;
          water_ml: number;
        }[];
      };
      get_nutrition_target: {
        Args: { p_day?: string };
        Returns: {
          carbs_g: number;
          created_at: string;
          effective_from: string;
          energy_kcal: number;
          fat_g: number;
          fiber_g: number | null;
          id: number;
          protein_g: number;
          salt_g: number | null;
          saturated_fat_g: number | null;
          source: Database["public"]["Enums"]["target_source"];
          sugars_g: number | null;
          updated_at: string;
          user_id: string;
          water_ml: number;
        };
        SetofOptions: {
          from: "*";
          to: "nutrition_targets";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      get_order: { Args: { p_order_id: number }; Returns: Json };
      get_profile_by_invite_code: {
        Args: { p_invite_code: string };
        Returns: {
          avatar_url: string;
          display_name: string;
          id: string;
          relationship: string;
          request_id: number;
          username: string;
        }[];
      };
      get_shop_status: { Args: Record<PropertyKey, never>; Returns: Json };
      get_status_history: {
        Args: { p_days?: number };
        Returns: {
          checks: number;
          component: string;
          day: string;
          failures: number;
          last_checked_at: string;
        }[];
      };
      get_weight_series: {
        Args: { p_from?: string; p_to?: string };
        Returns: {
          day: string;
          measurements: number;
          weight_kg: number;
        }[];
      };
      get_workout_history: {
        Args: { p_limit?: number; p_offset?: number };
        Returns: {
          duration_seconds: number;
          ended_at: string;
          energy_kcal: number;
          exercise_count: number;
          name: string;
          performed_on: string;
          session_id: number;
          set_count: number;
          started_at: string;
          status: Database["public"]["Enums"]["workout_session_status"];
          total_count: number;
          volume_kg: number;
          workout_id: number;
        }[];
      };
      get_workout_post_comments: {
        Args: { p_before_id?: number; p_post_id: number; p_thread_id?: number };
        Returns: Json;
      };
      get_workout_post_photo: { Args: { p_post_id: number }; Returns: string };
      get_workout_post_status: { Args: { p_session_id: number }; Returns: Json };
      get_workout_posts: { Args: { p_author_id?: string; p_before_id?: number }; Returns: Json };
      get_workout_session: { Args: { p_session_id: number }; Returns: Json };
      get_workouts_overview: {
        Args: Record<PropertyKey, never>;
        Returns: {
          estimated_duration_seconds: number;
          estimated_energy_kcal: number;
          exercise_count: number;
          is_favorite: boolean;
          last_completed_at: string;
          name: string;
          position: number;
          ready_at: string;
          recovery_hours: number;
          recovery_override: boolean;
          recovery_remaining_seconds: number;
          total_rest_seconds: number;
          total_sets: number;
          workout_id: number;
        }[];
      };
      log_cardio: {
        Args: {
          p_avg_heart_rate?: number;
          p_distance_km?: number;
          p_duration_seconds: number;
          p_incline_pct?: number;
          p_level?: number;
          p_session_exercise_id: number;
          p_speed_kmh?: number;
        };
        Returns: {
          avg_heart_rate: number | null;
          completed_at: string;
          distance_km: number | null;
          duration_seconds: number;
          energy_kcal: number;
          energy_method: string;
          exercise_id: number | null;
          id: number;
          incline_pct: number | null;
          level: number | null;
          performed_on: string;
          session_exercise_id: number;
          speed_kmh: number | null;
          user_id: string;
        };
        SetofOptions: {
          from: "*";
          to: "workout_cardio_entries";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      log_coaching_food: {
        Args: {
          p_day: string;
          p_food_id: number;
          p_meal: Database["public"]["Enums"]["meal_type"];
          p_quantity: number;
          p_relationship_id: string;
          p_request_id: string;
        };
        Returns: number;
      };
      log_coaching_workout: {
        Args: {
          p_day: string;
          p_exercises: Json;
          p_minutes: number;
          p_name: string;
          p_relationship_id: string;
          p_request_id: string;
        };
        Returns: number;
      };
      log_custom_meal: {
        Args: {
          p_client_request_id?: string;
          p_days?: string[];
          p_items: Json;
          p_meal: Database["public"]["Enums"]["meal_type"];
          p_name: string;
          p_save?: boolean;
          p_saved_meal_id?: number;
          p_source?: Database["public"]["Enums"]["log_source"];
        };
        Returns: Json;
      };
      log_food: {
        Args: {
          p_client_request_id?: string;
          p_days?: string[];
          p_food_id: number;
          p_meal: Database["public"]["Enums"]["meal_type"];
          p_portion_id?: number;
          p_quantity?: number;
          p_servings?: number;
          p_source?: Database["public"]["Enums"]["log_source"];
        };
        Returns: {
          amount: number | null;
          base_unit: Database["public"]["Enums"]["base_unit"];
          brand: string | null;
          carbs_g: number | null;
          client_request_id: string | null;
          counts_as_water: boolean;
          created_at: string;
          energy_kcal: number | null;
          fat_g: number | null;
          fiber_g: number | null;
          food_id: number | null;
          group_id: number | null;
          id: number;
          kind: Database["public"]["Enums"]["food_kind"];
          logged_on: string;
          meal: Database["public"]["Enums"]["meal_type"];
          name: string;
          nutrients: NonNullable<Json>;
          portion_id: number | null;
          portion_label: string | null;
          protein_g: number | null;
          quantity: number;
          recipe_photo_data: string | null;
          salt_g: number | null;
          saturated_fat_g: number | null;
          servings: number;
          source: Database["public"]["Enums"]["log_source"];
          sugars_g: number | null;
          updated_at: string;
          user_id: string;
          water_ml: number | null;
        }[];
        SetofOptions: {
          from: "*";
          to: "food_log_entries";
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      log_food_batch: {
        Args: {
          p_client_request_id: string;
          p_day: string;
          p_items: Json;
          p_meal: Database["public"]["Enums"]["meal_type"];
        };
        Returns: number[];
      };
      log_recipe: {
        Args: {
          p_client_request_id: string;
          p_day: string;
          p_meal: Database["public"]["Enums"]["meal_type"];
          p_recipe_id: number;
          p_servings: number;
        };
        Returns: number;
      };
      log_saved_meal: {
        Args: {
          p_client_request_id?: string;
          p_days?: string[];
          p_meal: Database["public"]["Enums"]["meal_type"];
          p_saved_meal_id: number;
          p_servings?: number;
        };
        Returns: Json;
      };
      log_workout_set: {
        Args: {
          p_load_kg: number;
          p_reps: number;
          p_session_exercise_id: number;
          p_set_number?: number;
        };
        Returns: {
          completed_at: string;
          e1rm_kg: number | null;
          exercise_id: number | null;
          id: number;
          load_kg: number;
          performed_on: string;
          reps: number;
          session_exercise_id: number;
          set_number: number;
          user_id: string;
        };
        SetofOptions: {
          from: "*";
          to: "workout_sets";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      pause_workout_session: { Args: { p_session_id: number }; Returns: Json };
      place_order: {
        Args: {
          p_client_request_id?: string;
          p_contact: Json;
          p_expected_total_czk?: number;
          p_note?: string;
          p_payment_method?: string;
          p_save_address?: boolean;
          p_shipping_method?: string;
        };
        Returns: Json;
      };
      preview_my_sharing: { Args: Record<PropertyKey, never>; Returns: Json };
      publish_workout_post: {
        Args: { p_caption?: string; p_photo?: string; p_session_id: number };
        Returns: number;
      };
      record_activity: { Args: Record<PropertyKey, never>; Returns: Json };
      record_status_checks: {
        Args: {
          p_checked_at: string;
          p_results: Json;
          p_run_id: number;
          p_source?: string;
          p_token: string;
        };
        Returns: number;
      };
      redeem_referral_code: { Args: { p_code: string }; Returns: boolean };
      remove_friend: { Args: { p_user_id: string }; Returns: boolean };
      request_coaching: { Args: { p_coach_id: string }; Returns: undefined };
      respond_friend_request: {
        Args: { p_accept: boolean; p_request_id: number };
        Returns: {
          addressee_id: string;
          created_at: string;
          id: number;
          requester_id: string;
          responded_at: string | null;
          status: Database["public"]["Enums"]["friend_request_status"];
        };
        SetofOptions: {
          from: "*";
          to: "friend_requests";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      resume_workout_session: { Args: { p_session_id: number }; Returns: Json };
      save_diary_meal: {
        Args: {
          p_client_request_id: string;
          p_day: string;
          p_entry_ids: number[];
          p_meal: Database["public"]["Enums"]["meal_type"];
          p_name: string;
        };
        Returns: number;
      };
      save_profile: { Args: { p_details?: Json; p_profile?: Json }; Returns: Json };
      save_workout: {
        Args: {
          p_client_request_id?: string;
          p_exercises: Json;
          p_name: string;
          p_workout_id: number;
        };
        Returns: number;
      };
      search_exercises: {
        Args: { p_limit?: number; p_muscle_group?: string; p_query?: string };
        Returns: {
          archived_at: string | null;
          cardio_type: string | null;
          created_at: string;
          description: string | null;
          equipment: string | null;
          id: number;
          kind: string;
          met: number;
          muscle_group: string;
          name: string;
          owner_id: string | null;
          search_text: string | null;
          secondary_muscle_groups: string[];
          slug: string | null;
          updated_at: string;
        }[];
        SetofOptions: {
          from: "*";
          to: "exercises";
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      search_foods: {
        Args: {
          p_kind?: Database["public"]["Enums"]["food_kind"];
          p_limit?: number;
          p_offset?: number;
          p_query: string;
        };
        Returns: {
          alcohol_vol_percent: number | null;
          barcode: string | null;
          base_unit: Database["public"]["Enums"]["base_unit"];
          brand: string | null;
          carbs_g: number | null;
          categories: string[];
          client_request_id: string | null;
          created_at: string;
          energy_kcal: number | null;
          fat_g: number | null;
          fiber_g: number | null;
          id: number;
          image_url: string | null;
          import_run_id: number | null;
          kind: Database["public"]["Enums"]["food_kind"];
          name: string;
          nutrients: NonNullable<Json>;
          nutrition_prepared: boolean;
          owner_id: string | null;
          popularity: number;
          protein_g: number | null;
          quantity_text: string | null;
          retired_at: string | null;
          salt_g: number | null;
          saturated_fat_g: number | null;
          search_text: string | null;
          source: Database["public"]["Enums"]["food_source"];
          source_ref: string | null;
          sugars_g: number | null;
          updated_at: string;
        }[];
        SetofOptions: {
          from: "*";
          to: "foods";
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      search_profiles: {
        Args: { p_limit?: number; p_query: string };
        Returns: {
          avatar_url: string;
          display_name: string;
          id: string;
          relationship: string;
          request_id: number;
          username: string;
        }[];
      };
      send_friend_request: {
        Args: { p_user_id: string };
        Returns: {
          addressee_id: string;
          created_at: string;
          id: number;
          requester_id: string;
          responded_at: string | null;
          status: Database["public"]["Enums"]["friend_request_status"];
        };
        SetofOptions: {
          from: "*";
          to: "friend_requests";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      send_friend_request_by_invite_code: {
        Args: { p_invite_code: string };
        Returns: {
          addressee_id: string;
          created_at: string;
          id: number;
          requester_id: string;
          responded_at: string | null;
          status: Database["public"]["Enums"]["friend_request_status"];
        };
        SetofOptions: {
          from: "*";
          to: "friend_requests";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      set_coach_mode: { Args: { p_enabled: boolean }; Returns: undefined };
      set_coaching_permissions: {
        Args: {
          p_nutrition: string;
          p_relationship_id: string;
          p_share_weight: boolean;
          p_workouts: string;
        };
        Returns: undefined;
      };
      set_workout_post_like: { Args: { p_liked: boolean; p_post_id: number }; Returns: Json };
      start_workout_session: { Args: { p_workout_id: number }; Returns: Json };
      submit_complaint: {
        Args: {
          p_client_request_id?: string;
          p_contact_email?: string;
          p_custom_request?: string;
          p_description: string;
          p_order_item_id: number;
          p_photo_paths?: string[];
          p_requested_resolution: Database["public"]["Enums"]["shop_complaint_resolution"];
        };
        Returns: Json;
      };
      submit_withdrawal: {
        Args: {
          p_bank_account?: string;
          p_client_request_id?: string;
          p_items: Json;
          p_order_id: number;
          p_reason?: string;
        };
        Returns: Json;
      };
      suggest_nutrition_targets: { Args: Record<PropertyKey, never>; Returns: Json };
      update_coaching: {
        Args: {
          p_action: string;
          p_nutrition?: string;
          p_relationship_id: string;
          p_workouts?: string;
        };
        Returns: undefined;
      };
      update_quick_nutrition_entry: {
        Args: {
          p_day: string;
          p_entry_id: number;
          p_meal: Database["public"]["Enums"]["meal_type"];
          p_nutrients: Json;
        };
        Returns: number;
      };
    };
    Enums: {
      activity_level: "sedentary" | "light" | "active" | "very_active";
      base_unit: "g" | "ml";
      capture_kind: "voice" | "photo";
      capture_status: "pending" | "processing" | "ready" | "failed" | "confirmed" | "discarded";
      consent_kind:
        | "terms"
        | "privacy"
        | "personalization"
        | "analytics_cookies"
        | "marketing_cookies"
        | "marketing_emails";
      food_kind: "food" | "drink";
      food_source: "off" | "system" | "user";
      friend_request_status: "pending" | "accepted" | "declined" | "cancelled";
      log_source:
        | "manual"
        | "barcode"
        | "voice"
        | "photo"
        | "saved_meal"
        | "custom_meal"
        | "quick_add"
        | "recipe";
      meal_planning_frequency: "never" | "rarely" | "sometimes" | "often" | "always";
      meal_type: "breakfast" | "lunch" | "dinner" | "snack";
      portion_kind: "package" | "serving" | "piece" | "custom";
      push_platform: "web" | "ios" | "android";
      reminder_kind: "meal" | "water" | "workout" | "daily_check";
      sex: "male" | "female";
      shop_complaint_resolution: "repair" | "replacement" | "discount" | "withdrawal" | "other";
      shop_complaint_status: "received" | "in_review" | "resolved" | "rejected";
      shop_order_status: "received" | "shipped" | "delivered" | "cancelled";
      shop_withdrawal_status: "received" | "approved" | "refunded" | "rejected";
      target_source: "suggested" | "manual";
      user_goal:
        | "lose_weight"
        | "maintain_weight"
        | "gain_weight"
        | "build_muscle"
        | "improve_diet"
        | "plan_meals"
        | "manage_stress"
        | "stay_active";
      workout_session_status: "in_progress" | "paused" | "completed" | "aborted";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {
      activity_level: ["sedentary", "light", "active", "very_active"],
      base_unit: ["g", "ml"],
      capture_kind: ["voice", "photo"],
      capture_status: ["pending", "processing", "ready", "failed", "confirmed", "discarded"],
      consent_kind: [
        "terms",
        "privacy",
        "personalization",
        "analytics_cookies",
        "marketing_cookies",
        "marketing_emails",
      ],
      food_kind: ["food", "drink"],
      food_source: ["off", "system", "user"],
      friend_request_status: ["pending", "accepted", "declined", "cancelled"],
      log_source: [
        "manual",
        "barcode",
        "voice",
        "photo",
        "saved_meal",
        "custom_meal",
        "quick_add",
        "recipe",
      ],
      meal_planning_frequency: ["never", "rarely", "sometimes", "often", "always"],
      meal_type: ["breakfast", "lunch", "dinner", "snack"],
      portion_kind: ["package", "serving", "piece", "custom"],
      push_platform: ["web", "ios", "android"],
      reminder_kind: ["meal", "water", "workout", "daily_check"],
      sex: ["male", "female"],
      shop_complaint_resolution: ["repair", "replacement", "discount", "withdrawal", "other"],
      shop_complaint_status: ["received", "in_review", "resolved", "rejected"],
      shop_order_status: ["received", "shipped", "delivered", "cancelled"],
      shop_withdrawal_status: ["received", "approved", "refunded", "rejected"],
      target_source: ["suggested", "manual"],
      user_goal: [
        "lose_weight",
        "maintain_weight",
        "gain_weight",
        "build_muscle",
        "improve_diet",
        "plan_meals",
        "manage_stress",
        "stay_active",
      ],
      workout_session_status: ["in_progress", "paused", "completed", "aborted"],
    },
  },
} as const;
