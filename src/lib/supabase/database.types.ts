export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      completion_evidence_rules: {
        Row: {
          actor_id: string
          created_at: string
          minimum_photos: number
          reason: string
          service_id: string
          version: number
        }
        Insert: {
          actor_id: string
          created_at?: string
          minimum_photos: number
          reason: string
          service_id: string
          version: number
        }
        Update: {
          actor_id?: string
          created_at?: string
          minimum_photos?: number
          reason?: string
          service_id?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "completion_evidence_rules_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services_catalog"
            referencedColumns: ["id"]
          },
        ]
      }
      contact_submissions: {
        Row: {
          created_at: string
          email: string
          first_name: string
          id: string
          last_name: string
          message: string
          phone: string | null
          subject: string
        }
        Insert: {
          created_at?: string
          email: string
          first_name: string
          id?: string
          last_name: string
          message: string
          phone?: string | null
          subject: string
        }
        Update: {
          created_at?: string
          email?: string
          first_name?: string
          id?: string
          last_name?: string
          message?: string
          phone?: string | null
          subject?: string
        }
        Relationships: []
      }
      contractor_gallery: {
        Row: {
          caption: string | null
          contractor_id: string
          created_at: string
          id: string
          image_url: string
          sort_order: number
        }
        Insert: {
          caption?: string | null
          contractor_id: string
          created_at?: string
          id?: string
          image_url: string
          sort_order?: number
        }
        Update: {
          caption?: string | null
          contractor_id?: string
          created_at?: string
          id?: string
          image_url?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "contractor_gallery_contractor_id_fkey"
            columns: ["contractor_id"]
            isOneToOne: false
            referencedRelation: "contractors"
            referencedColumns: ["id"]
          },
        ]
      }
      contractor_gallery_pairs: {
        Row: {
          after_id: string
          before_id: string
          contractor_id: string
          id: string
          title: string
        }
        Insert: {
          after_id: string
          before_id: string
          contractor_id: string
          id?: string
          title: string
        }
        Update: {
          after_id?: string
          before_id?: string
          contractor_id?: string
          id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "contractor_gallery_pairs_after_photo_fkey"
            columns: ["after_id", "contractor_id"]
            isOneToOne: false
            referencedRelation: "contractor_gallery"
            referencedColumns: ["id", "contractor_id"]
          },
          {
            foreignKeyName: "contractor_gallery_pairs_before_photo_fkey"
            columns: ["before_id", "contractor_id"]
            isOneToOne: false
            referencedRelation: "contractor_gallery"
            referencedColumns: ["id", "contractor_id"]
          },
          {
            foreignKeyName: "contractor_gallery_pairs_contractor_id_fkey"
            columns: ["contractor_id"]
            isOneToOne: false
            referencedRelation: "contractors"
            referencedColumns: ["id"]
          },
        ]
      }
      contractor_gallery_services: {
        Row: {
          contractor_id: string
          created_at: string
          gallery_id: string
          service_id: string
        }
        Insert: {
          contractor_id: string
          created_at?: string
          gallery_id: string
          service_id: string
        }
        Update: {
          contractor_id?: string
          created_at?: string
          gallery_id?: string
          service_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "contractor_gallery_services_photo_fkey"
            columns: ["gallery_id", "contractor_id"]
            isOneToOne: false
            referencedRelation: "contractor_gallery"
            referencedColumns: ["id", "contractor_id"]
          },
          {
            foreignKeyName: "contractor_gallery_services_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services_catalog"
            referencedColumns: ["id"]
          },
        ]
      }
      contractor_service_zips: {
        Row: {
          contractor_id: string
          created_at: string
          id: string
          zip_code: string
        }
        Insert: {
          contractor_id: string
          created_at?: string
          id?: string
          zip_code: string
        }
        Update: {
          contractor_id?: string
          created_at?: string
          id?: string
          zip_code?: string
        }
        Relationships: [
          {
            foreignKeyName: "contractor_service_zips_contractor_id_fkey"
            columns: ["contractor_id"]
            isOneToOne: false
            referencedRelation: "contractors"
            referencedColumns: ["id"]
          },
        ]
      }
      contractors: {
        Row: {
          badges: string[] | null
          bio: string | null
          created_at: string
          email: string | null
          id: string
          is_active: boolean | null
          jobs_completed: number | null
          location: string | null
          logo_url: string | null
          marketing_enabled: boolean
          name: string
          our_promise: string | null
          payouts_paused: boolean
          payouts_paused_at: string | null
          payouts_paused_reason: string | null
          phone: string | null
          rating: number | null
          services: string[]
          special_offer: string | null
          tagline: string | null
          updated_at: string
          user_id: string | null
          verified_specialty: string | null
          video_url: string | null
          website: string | null
          years_experience: number | null
        }
        Insert: {
          badges?: string[] | null
          bio?: string | null
          created_at?: string
          email?: string | null
          id?: string
          is_active?: boolean | null
          jobs_completed?: number | null
          location?: string | null
          logo_url?: string | null
          marketing_enabled?: boolean
          name: string
          our_promise?: string | null
          payouts_paused?: boolean
          payouts_paused_at?: string | null
          payouts_paused_reason?: string | null
          phone?: string | null
          rating?: number | null
          services?: string[]
          special_offer?: string | null
          tagline?: string | null
          updated_at?: string
          user_id?: string | null
          verified_specialty?: string | null
          video_url?: string | null
          website?: string | null
          years_experience?: number | null
        }
        Update: {
          badges?: string[] | null
          bio?: string | null
          created_at?: string
          email?: string | null
          id?: string
          is_active?: boolean | null
          jobs_completed?: number | null
          location?: string | null
          logo_url?: string | null
          marketing_enabled?: boolean
          name?: string
          our_promise?: string | null
          payouts_paused?: boolean
          payouts_paused_at?: string | null
          payouts_paused_reason?: string | null
          phone?: string | null
          rating?: number | null
          services?: string[]
          special_offer?: string | null
          tagline?: string | null
          updated_at?: string
          user_id?: string | null
          verified_specialty?: string | null
          video_url?: string | null
          website?: string | null
          years_experience?: number | null
        }
        Relationships: []
      }
      coverage_areas: {
        Row: {
          city: string
          created_at: string
          has_waitlist: boolean
          id: string
          is_active: boolean
          state: string
          updated_at: string
          zip_code: string
        }
        Insert: {
          city: string
          created_at?: string
          has_waitlist?: boolean
          id?: string
          is_active?: boolean
          state?: string
          updated_at?: string
          zip_code: string
        }
        Update: {
          city?: string
          created_at?: string
          has_waitlist?: boolean
          id?: string
          is_active?: boolean
          state?: string
          updated_at?: string
          zip_code?: string
        }
        Relationships: []
      }
      dispute_appeals: {
        Row: {
          created_at: string
          dispute_id: string
          homeowner_id: string
          id: string
          reason: string
          resolution_version: number
          ticket_id: string
        }
        Insert: {
          created_at?: string
          dispute_id: string
          homeowner_id: string
          id?: string
          reason: string
          resolution_version: number
          ticket_id: string
        }
        Update: {
          created_at?: string
          dispute_id?: string
          homeowner_id?: string
          id?: string
          reason?: string
          resolution_version?: number
          ticket_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "dispute_appeals_dispute_id_fkey"
            columns: ["dispute_id"]
            isOneToOne: false
            referencedRelation: "disputes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dispute_appeals_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "support_tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      dispute_decisions: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          dispute_id: string
          from_status: Database["public"]["Enums"]["dispute_status"]
          from_version: number
          id: string
          notes: string | null
          request_key: string | null
          seq: number
          to_status: Database["public"]["Enums"]["dispute_status"]
          to_version: number
        }
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          dispute_id: string
          from_status: Database["public"]["Enums"]["dispute_status"]
          from_version: number
          id?: string
          notes?: string | null
          request_key?: string | null
          seq?: never
          to_status: Database["public"]["Enums"]["dispute_status"]
          to_version: number
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          dispute_id?: string
          from_status?: Database["public"]["Enums"]["dispute_status"]
          from_version?: number
          id?: string
          notes?: string | null
          request_key?: string | null
          seq?: never
          to_status?: Database["public"]["Enums"]["dispute_status"]
          to_version?: number
        }
        Relationships: [
          {
            foreignKeyName: "dispute_decisions_dispute_id_fkey"
            columns: ["dispute_id"]
            isOneToOne: false
            referencedRelation: "disputes"
            referencedColumns: ["id"]
          },
        ]
      }
      dispute_submissions: {
        Row: {
          author_id: string
          author_role: string
          created_at: string
          dispute_id: string
          id: string
          photo_id: string | null
          request_key: string
          seq: number
          statement: string | null
        }
        Insert: {
          author_id: string
          author_role: string
          created_at?: string
          dispute_id: string
          id?: string
          photo_id?: string | null
          request_key: string
          seq?: never
          statement?: string | null
        }
        Update: {
          author_id?: string
          author_role?: string
          created_at?: string
          dispute_id?: string
          id?: string
          photo_id?: string | null
          request_key?: string
          seq?: never
          statement?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "dispute_submissions_dispute_id_fkey"
            columns: ["dispute_id"]
            isOneToOne: false
            referencedRelation: "disputes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dispute_submissions_photo_id_fkey"
            columns: ["photo_id"]
            isOneToOne: false
            referencedRelation: "job_photos"
            referencedColumns: ["id"]
          },
        ]
      }
      disputes: {
        Row: {
          completion_at: string | null
          created_at: string
          homeowner_id: string
          id: string
          job_id: string
          raised_at: string
          reason: string | null
          reason_category: string | null
          resolution_notes: string | null
          resolution_version: number
          resolved_at: string | null
          status: Database["public"]["Enums"]["dispute_status"]
          ticket_id: string | null
          updated_at: string
          vendor_id: string | null
        }
        Insert: {
          completion_at?: string | null
          created_at?: string
          homeowner_id: string
          id?: string
          job_id: string
          raised_at?: string
          reason?: string | null
          reason_category?: string | null
          resolution_notes?: string | null
          resolution_version?: number
          resolved_at?: string | null
          status?: Database["public"]["Enums"]["dispute_status"]
          ticket_id?: string | null
          updated_at?: string
          vendor_id?: string | null
        }
        Update: {
          completion_at?: string | null
          created_at?: string
          homeowner_id?: string
          id?: string
          job_id?: string
          raised_at?: string
          reason?: string | null
          reason_category?: string | null
          resolution_notes?: string | null
          resolution_version?: number
          resolved_at?: string | null
          status?: Database["public"]["Enums"]["dispute_status"]
          ticket_id?: string | null
          updated_at?: string
          vendor_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "disputes_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "service_requests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "disputes_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "support_tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      featured_providers: {
        Row: {
          contractor_id: string
          created_at: string
          end_date: string | null
          headline: string | null
          id: string
          is_active: boolean
          start_date: string
          tier: string
          updated_at: string
        }
        Insert: {
          contractor_id: string
          created_at?: string
          end_date?: string | null
          headline?: string | null
          id?: string
          is_active?: boolean
          start_date?: string
          tier?: string
          updated_at?: string
        }
        Update: {
          contractor_id?: string
          created_at?: string
          end_date?: string | null
          headline?: string | null
          id?: string
          is_active?: boolean
          start_date?: string
          tier?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "featured_providers_contractor_id_fkey"
            columns: ["contractor_id"]
            isOneToOne: false
            referencedRelation: "contractors"
            referencedColumns: ["id"]
          },
        ]
      }
      home_profiles: {
        Row: {
          bathrooms: number | null
          bedrooms: number | null
          created_at: string
          has_deck_patio: boolean | null
          has_fence: boolean | null
          has_irrigation: boolean | null
          has_pool: boolean | null
          has_trees: boolean | null
          has_yard: boolean | null
          home_age_range: string
          id: string
          is_complete: boolean | null
          ownership_duration: string
          ownership_type: string
          property_type: string
          square_footage: string
          updated_at: string
          user_id: string
        }
        Insert: {
          bathrooms?: number | null
          bedrooms?: number | null
          created_at?: string
          has_deck_patio?: boolean | null
          has_fence?: boolean | null
          has_irrigation?: boolean | null
          has_pool?: boolean | null
          has_trees?: boolean | null
          has_yard?: boolean | null
          home_age_range?: string
          id?: string
          is_complete?: boolean | null
          ownership_duration?: string
          ownership_type?: string
          property_type?: string
          square_footage?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          bathrooms?: number | null
          bedrooms?: number | null
          created_at?: string
          has_deck_patio?: boolean | null
          has_fence?: boolean | null
          has_irrigation?: boolean | null
          has_pool?: boolean | null
          has_trees?: boolean | null
          has_yard?: boolean | null
          home_age_range?: string
          id?: string
          is_complete?: boolean | null
          ownership_duration?: string
          ownership_type?: string
          property_type?: string
          square_footage?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      internal_worker_tokens: {
        Row: {
          created_at: string
          name: string
          token: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          name: string
          token: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          name?: string
          token?: string
          updated_at?: string
        }
        Relationships: []
      }
      invoices: {
        Row: {
          amount: number
          base_amount: number | null
          contractor_id: string | null
          created_at: string
          customer_id: string
          due_date: string | null
          id: string
          invoice_number: string
          is_deposit: boolean
          notes: string | null
          paid_at: string | null
          paid_by_customer_at: string | null
          platform_fee: number
          promotion_id: string | null
          release_eligible_at: string | null
          released_at: string | null
          service_request_id: string | null
          status: Database["public"]["Enums"]["invoice_status"]
          stripe_payment_id: string | null
          stripe_payment_intent_id: string | null
          stripe_session_id: string | null
          updated_at: string
          vendor_payout: number
        }
        Insert: {
          amount: number
          base_amount?: number | null
          contractor_id?: string | null
          created_at?: string
          customer_id: string
          due_date?: string | null
          id?: string
          invoice_number: string
          is_deposit?: boolean
          notes?: string | null
          paid_at?: string | null
          paid_by_customer_at?: string | null
          platform_fee?: number
          promotion_id?: string | null
          release_eligible_at?: string | null
          released_at?: string | null
          service_request_id?: string | null
          status?: Database["public"]["Enums"]["invoice_status"]
          stripe_payment_id?: string | null
          stripe_payment_intent_id?: string | null
          stripe_session_id?: string | null
          updated_at?: string
          vendor_payout?: number
        }
        Update: {
          amount?: number
          base_amount?: number | null
          contractor_id?: string | null
          created_at?: string
          customer_id?: string
          due_date?: string | null
          id?: string
          invoice_number?: string
          is_deposit?: boolean
          notes?: string | null
          paid_at?: string | null
          paid_by_customer_at?: string | null
          platform_fee?: number
          promotion_id?: string | null
          release_eligible_at?: string | null
          released_at?: string | null
          service_request_id?: string | null
          status?: Database["public"]["Enums"]["invoice_status"]
          stripe_payment_id?: string | null
          stripe_payment_intent_id?: string | null
          stripe_session_id?: string | null
          updated_at?: string
          vendor_payout?: number
        }
        Relationships: [
          {
            foreignKeyName: "invoices_contractor_id_fkey"
            columns: ["contractor_id"]
            isOneToOne: false
            referencedRelation: "contractors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_promotion_id_fkey"
            columns: ["promotion_id"]
            isOneToOne: false
            referencedRelation: "package_promotions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_service_request_id_fkey"
            columns: ["service_request_id"]
            isOneToOne: false
            referencedRelation: "service_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      job_completion_evidence: {
        Row: {
          attempt: number
          bucket_id: string
          id: string
          job_id: string
          minimum_photos: number
          object_id: string
          object_name: string
          position: number
          recorded_at: string
          recorded_by: string | null
          rule_version: number
          uploader_id: string
        }
        Insert: {
          attempt: number
          bucket_id: string
          id?: string
          job_id: string
          minimum_photos: number
          object_id: string
          object_name: string
          position: number
          recorded_at?: string
          recorded_by?: string | null
          rule_version: number
          uploader_id: string
        }
        Update: {
          attempt?: number
          bucket_id?: string
          id?: string
          job_id?: string
          minimum_photos?: number
          object_id?: string
          object_name?: string
          position?: number
          recorded_at?: string
          recorded_by?: string | null
          rule_version?: number
          uploader_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "job_completion_evidence_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "service_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      job_events: {
        Row: {
          actor_id: string | null
          created_at: string
          event_type: Database["public"]["Enums"]["job_event_type"]
          id: string
          job_id: string
          metadata: Json | null
        }
        Insert: {
          actor_id?: string | null
          created_at?: string
          event_type: Database["public"]["Enums"]["job_event_type"]
          id?: string
          job_id: string
          metadata?: Json | null
        }
        Update: {
          actor_id?: string | null
          created_at?: string
          event_type?: Database["public"]["Enums"]["job_event_type"]
          id?: string
          job_id?: string
          metadata?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "job_events_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "service_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      job_match_attempts: {
        Row: {
          accepted_at: string | null
          attempt_number: number
          base_price: number | null
          contractor_id: string
          created_at: string
          declined_at: string | null
          effective_price: number | null
          expires_at: string | null
          frequency: string | null
          id: string
          offer_path: string | null
          offered_at: string
          outcome: string
          package_id: string | null
          package_tier_id: string | null
          promotion_id: string | null
          rank_order: number | null
          reason: string | null
          responded_at: string | null
          response_actor_id: string | null
          score: number | null
          score_breakdown: Json
          service_request_id: string
          updated_at: string
          withdrawn_at: string | null
        }
        Insert: {
          accepted_at?: string | null
          attempt_number?: number
          base_price?: number | null
          contractor_id: string
          created_at?: string
          declined_at?: string | null
          effective_price?: number | null
          expires_at?: string | null
          frequency?: string | null
          id?: string
          offer_path?: string | null
          offered_at?: string
          outcome?: string
          package_id?: string | null
          package_tier_id?: string | null
          promotion_id?: string | null
          rank_order?: number | null
          reason?: string | null
          responded_at?: string | null
          response_actor_id?: string | null
          score?: number | null
          score_breakdown?: Json
          service_request_id: string
          updated_at?: string
          withdrawn_at?: string | null
        }
        Update: {
          accepted_at?: string | null
          attempt_number?: number
          base_price?: number | null
          contractor_id?: string
          created_at?: string
          declined_at?: string | null
          effective_price?: number | null
          expires_at?: string | null
          frequency?: string | null
          id?: string
          offer_path?: string | null
          offered_at?: string
          outcome?: string
          package_id?: string | null
          package_tier_id?: string | null
          promotion_id?: string | null
          rank_order?: number | null
          reason?: string | null
          responded_at?: string | null
          response_actor_id?: string | null
          score?: number | null
          score_breakdown?: Json
          service_request_id?: string
          updated_at?: string
          withdrawn_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "job_match_attempts_contractor_id_fkey"
            columns: ["contractor_id"]
            isOneToOne: false
            referencedRelation: "contractors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_match_attempts_package_id_fkey"
            columns: ["package_id"]
            isOneToOne: false
            referencedRelation: "vendor_packages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_match_attempts_package_tier_id_fkey"
            columns: ["package_tier_id"]
            isOneToOne: false
            referencedRelation: "package_tiers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_match_attempts_promotion_id_fkey"
            columns: ["promotion_id"]
            isOneToOne: false
            referencedRelation: "package_promotions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_match_attempts_service_request_id_fkey"
            columns: ["service_request_id"]
            isOneToOne: false
            referencedRelation: "service_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      job_offer_terms: {
        Row: {
          addon_cents: number
          consent_hash: string
          content_hash: string
          contractor_id: string
          created_at: string
          id: string
          level_cents: number
          offer_id: string
          package_id: string
          package_tier_id: string
          request_id: string
          terms: Json
          total_cents: number
        }
        Insert: {
          addon_cents: number
          consent_hash: string
          content_hash: string
          contractor_id: string
          created_at?: string
          id: string
          level_cents: number
          offer_id: string
          package_id: string
          package_tier_id: string
          request_id: string
          terms: Json
          total_cents: number
        }
        Update: {
          addon_cents?: number
          consent_hash?: string
          content_hash?: string
          contractor_id?: string
          created_at?: string
          id?: string
          level_cents?: number
          offer_id?: string
          package_id?: string
          package_tier_id?: string
          request_id?: string
          terms?: Json
          total_cents?: number
        }
        Relationships: [
          {
            foreignKeyName: "job_offer_terms_contractor_id_fkey"
            columns: ["contractor_id"]
            isOneToOne: false
            referencedRelation: "contractors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_offer_terms_offer_id_fkey"
            columns: ["offer_id"]
            isOneToOne: true
            referencedRelation: "job_match_attempts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_offer_terms_package_id_fkey"
            columns: ["package_id"]
            isOneToOne: false
            referencedRelation: "vendor_packages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_offer_terms_package_tier_id_fkey"
            columns: ["package_tier_id"]
            isOneToOne: false
            referencedRelation: "package_tiers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_offer_terms_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "service_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      job_offer_terms_responses: {
        Row: {
          accepted: boolean
          actor_id: string
          before_value: Json
          consent_hash: string
          content_hash: string
          created_at: string
          id: string
          offer_id: string
          reason: string | null
          request_id: string
          response_key: string
          terms_id: string
          via: string
        }
        Insert: {
          accepted: boolean
          actor_id: string
          before_value: Json
          consent_hash: string
          content_hash: string
          created_at?: string
          id?: string
          offer_id: string
          reason?: string | null
          request_id: string
          response_key: string
          terms_id: string
          via?: string
        }
        Update: {
          accepted?: boolean
          actor_id?: string
          before_value?: Json
          consent_hash?: string
          content_hash?: string
          created_at?: string
          id?: string
          offer_id?: string
          reason?: string | null
          request_id?: string
          response_key?: string
          terms_id?: string
          via?: string
        }
        Relationships: [
          {
            foreignKeyName: "job_offer_terms_responses_offer_id_fkey"
            columns: ["offer_id"]
            isOneToOne: false
            referencedRelation: "job_match_attempts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_offer_terms_responses_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "service_requests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_offer_terms_responses_terms_id_fkey"
            columns: ["terms_id"]
            isOneToOne: true
            referencedRelation: "job_offer_terms"
            referencedColumns: ["id"]
          },
        ]
      }
      job_operation_adjustments: {
        Row: {
          actor_id: string
          adjustment_key: string
          before_value: Json
          created_at: string
          id: string
          job_id: string
          kind: string
          operation_id: string
          reason: string
          revised: Json
        }
        Insert: {
          actor_id: string
          adjustment_key: string
          before_value: Json
          created_at?: string
          id?: string
          job_id: string
          kind: string
          operation_id: string
          reason: string
          revised: Json
        }
        Update: {
          actor_id?: string
          adjustment_key?: string
          before_value?: Json
          created_at?: string
          id?: string
          job_id?: string
          kind?: string
          operation_id?: string
          reason?: string
          revised?: Json
        }
        Relationships: [
          {
            foreignKeyName: "job_operation_adjustments_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "service_requests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_operation_adjustments_operation_id_fkey"
            columns: ["operation_id"]
            isOneToOne: false
            referencedRelation: "job_operations"
            referencedColumns: ["id"]
          },
        ]
      }
      job_operations: {
        Row: {
          actor_id: string
          before_value: Json
          created_at: string
          id: string
          job_id: string
          kind: string
          operation_key: string
          policy_assessment: Json
          reason: string
          seq: number
        }
        Insert: {
          actor_id: string
          before_value: Json
          created_at?: string
          id?: string
          job_id: string
          kind: string
          operation_key: string
          policy_assessment: Json
          reason: string
          seq?: never
        }
        Update: {
          actor_id?: string
          before_value?: Json
          created_at?: string
          id?: string
          job_id?: string
          kind?: string
          operation_key?: string
          policy_assessment?: Json
          reason?: string
          seq?: never
        }
        Relationships: [
          {
            foreignKeyName: "job_operations_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "service_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      job_photos: {
        Row: {
          caption: string | null
          created_at: string
          id: string
          job_visit_id: string | null
          photo_type: string
          photo_url: string
          service_request_id: string
          uploaded_by: string
          uploader_role: string
          visit_date: string
        }
        Insert: {
          caption?: string | null
          created_at?: string
          id?: string
          job_visit_id?: string | null
          photo_type?: string
          photo_url: string
          service_request_id: string
          uploaded_by: string
          uploader_role: string
          visit_date?: string
        }
        Update: {
          caption?: string | null
          created_at?: string
          id?: string
          job_visit_id?: string | null
          photo_type?: string
          photo_url?: string
          service_request_id?: string
          uploaded_by?: string
          uploader_role?: string
          visit_date?: string
        }
        Relationships: [
          {
            foreignKeyName: "job_photos_job_visit_id_fkey"
            columns: ["job_visit_id"]
            isOneToOne: false
            referencedRelation: "job_visits"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_photos_service_request_id_fkey"
            columns: ["service_request_id"]
            isOneToOne: false
            referencedRelation: "service_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      job_replacement_proposals: {
        Row: {
          actor_id: string
          after_search_deadline: boolean
          contractor_id: string
          created_at: string
          id: string
          job_id: string
          local_start: string
          match_attempt_id: string
          original_start: string | null
          proposal_key: string
          reason: string
          search_deadline: string | null
          seq: number
          starts_at: string
          terms: Json
          withdrawal_operation_id: string
        }
        Insert: {
          actor_id: string
          after_search_deadline: boolean
          contractor_id: string
          created_at?: string
          id?: string
          job_id: string
          local_start: string
          match_attempt_id: string
          original_start?: string | null
          proposal_key: string
          reason: string
          search_deadline?: string | null
          seq?: never
          starts_at: string
          terms: Json
          withdrawal_operation_id: string
        }
        Update: {
          actor_id?: string
          after_search_deadline?: boolean
          contractor_id?: string
          created_at?: string
          id?: string
          job_id?: string
          local_start?: string
          match_attempt_id?: string
          original_start?: string | null
          proposal_key?: string
          reason?: string
          search_deadline?: string | null
          seq?: never
          starts_at?: string
          terms?: Json
          withdrawal_operation_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "job_replacement_proposals_contractor_id_fkey"
            columns: ["contractor_id"]
            isOneToOne: false
            referencedRelation: "contractors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_replacement_proposals_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "service_requests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_replacement_proposals_match_attempt_id_fkey"
            columns: ["match_attempt_id"]
            isOneToOne: false
            referencedRelation: "job_match_attempts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_replacement_proposals_withdrawal_operation_id_fkey"
            columns: ["withdrawal_operation_id"]
            isOneToOne: false
            referencedRelation: "job_operations"
            referencedColumns: ["id"]
          },
        ]
      }
      job_replacement_responses: {
        Row: {
          accepted: boolean
          actor_id: string
          before_value: Json
          created_at: string
          id: string
          job_id: string
          proposal_id: string
          reason: string | null
          response_key: string
        }
        Insert: {
          accepted: boolean
          actor_id: string
          before_value: Json
          created_at?: string
          id?: string
          job_id: string
          proposal_id: string
          reason?: string | null
          response_key: string
        }
        Update: {
          accepted?: boolean
          actor_id?: string
          before_value?: Json
          created_at?: string
          id?: string
          job_id?: string
          proposal_id?: string
          reason?: string | null
          response_key?: string
        }
        Relationships: [
          {
            foreignKeyName: "job_replacement_responses_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "service_requests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_replacement_responses_proposal_id_fkey"
            columns: ["proposal_id"]
            isOneToOne: true
            referencedRelation: "job_replacement_proposals"
            referencedColumns: ["id"]
          },
        ]
      }
      job_reschedule_responses: {
        Row: {
          accepted: boolean
          actor_id: string
          before_value: Json
          created_at: string
          id: string
          job_id: string
          reason: string | null
          request_operation_id: string
          response_key: string
          seq: number
        }
        Insert: {
          accepted: boolean
          actor_id: string
          before_value: Json
          created_at?: string
          id?: string
          job_id: string
          reason?: string | null
          request_operation_id: string
          response_key: string
          seq?: never
        }
        Update: {
          accepted?: boolean
          actor_id?: string
          before_value?: Json
          created_at?: string
          id?: string
          job_id?: string
          reason?: string | null
          request_operation_id?: string
          response_key?: string
          seq?: never
        }
        Relationships: [
          {
            foreignKeyName: "job_reschedule_responses_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "service_requests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_reschedule_responses_request_operation_id_fkey"
            columns: ["request_operation_id"]
            isOneToOne: true
            referencedRelation: "job_operations"
            referencedColumns: ["id"]
          },
        ]
      }
      job_status_rejections: {
        Row: {
          actor_id: string | null
          context: Json | null
          created_at: string
          from_status: string | null
          id: string
          job_id: string | null
          reason: string
          to_status: string | null
        }
        Insert: {
          actor_id?: string | null
          context?: Json | null
          created_at?: string
          from_status?: string | null
          id?: string
          job_id?: string | null
          reason: string
          to_status?: string | null
        }
        Update: {
          actor_id?: string | null
          context?: Json | null
          created_at?: string
          from_status?: string | null
          id?: string
          job_id?: string | null
          reason?: string
          to_status?: string | null
        }
        Relationships: []
      }
      job_visits: {
        Row: {
          completed_at: string | null
          created_at: string
          id: string
          scheduled_date: string
          service_request_id: string
          status: string
          updated_at: string
          vendor_notes: string | null
          visit_number: number
        }
        Insert: {
          completed_at?: string | null
          created_at?: string
          id?: string
          scheduled_date: string
          service_request_id: string
          status?: string
          updated_at?: string
          vendor_notes?: string | null
          visit_number: number
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          id?: string
          scheduled_date?: string
          service_request_id?: string
          status?: string
          updated_at?: string
          vendor_notes?: string | null
          visit_number?: number
        }
        Relationships: [
          {
            foreignKeyName: "job_visits_service_request_id_fkey"
            columns: ["service_request_id"]
            isOneToOne: false
            referencedRelation: "service_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      lifecycle_worker_runs: {
        Row: {
          actor_id: string | null
          completed_at: string
          id: string
          summary: Json
        }
        Insert: {
          actor_id?: string | null
          completed_at?: string
          id: string
          summary: Json
        }
        Update: {
          actor_id?: string | null
          completed_at?: string
          id?: string
          summary?: Json
        }
        Relationships: []
      }
      loyalty_accounts: {
        Row: {
          created_at: string
          current_tier: Database["public"]["Enums"]["loyalty_tier"]
          id: string
          lifetime_points: number
          points_balance: number
          tier_updated_at: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          current_tier?: Database["public"]["Enums"]["loyalty_tier"]
          id?: string
          lifetime_points?: number
          points_balance?: number
          tier_updated_at?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          current_tier?: Database["public"]["Enums"]["loyalty_tier"]
          id?: string
          lifetime_points?: number
          points_balance?: number
          tier_updated_at?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      loyalty_redemptions: {
        Row: {
          created_at: string
          fulfilled_at: string | null
          id: string
          points_cost: number
          reward_id: string
          status: Database["public"]["Enums"]["redemption_status"]
          user_id: string
        }
        Insert: {
          created_at?: string
          fulfilled_at?: string | null
          id?: string
          points_cost: number
          reward_id: string
          status?: Database["public"]["Enums"]["redemption_status"]
          user_id: string
        }
        Update: {
          created_at?: string
          fulfilled_at?: string | null
          id?: string
          points_cost?: number
          reward_id?: string
          status?: Database["public"]["Enums"]["redemption_status"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "loyalty_redemptions_reward_id_fkey"
            columns: ["reward_id"]
            isOneToOne: false
            referencedRelation: "loyalty_rewards"
            referencedColumns: ["id"]
          },
        ]
      }
      loyalty_rewards: {
        Row: {
          category: string
          created_at: string
          description: string | null
          id: string
          is_active: boolean
          min_tier: Database["public"]["Enums"]["loyalty_tier"]
          name: string
          points_cost: number
          sort_order: number
          updated_at: string
        }
        Insert: {
          category?: string
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          min_tier?: Database["public"]["Enums"]["loyalty_tier"]
          name: string
          points_cost: number
          sort_order?: number
          updated_at?: string
        }
        Update: {
          category?: string
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          min_tier?: Database["public"]["Enums"]["loyalty_tier"]
          name?: string
          points_cost?: number
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      loyalty_transactions: {
        Row: {
          created_at: string
          delta: number
          id: string
          metadata: Json | null
          reason: string
          source_id: string | null
          source_type: Database["public"]["Enums"]["loyalty_source_type"]
          user_id: string
        }
        Insert: {
          created_at?: string
          delta: number
          id?: string
          metadata?: Json | null
          reason: string
          source_id?: string | null
          source_type: Database["public"]["Enums"]["loyalty_source_type"]
          user_id: string
        }
        Update: {
          created_at?: string
          delta?: number
          id?: string
          metadata?: Json | null
          reason?: string
          source_id?: string | null
          source_type?: Database["public"]["Enums"]["loyalty_source_type"]
          user_id?: string
        }
        Relationships: []
      }
      matching_fallback_consents: {
        Row: {
          homeowner_id: string
          preferred_contractor_id: string
          recorded_at: string
          request_id: string
        }
        Insert: {
          homeowner_id: string
          preferred_contractor_id: string
          recorded_at?: string
          request_id: string
        }
        Update: {
          homeowner_id?: string
          preferred_contractor_id?: string
          recorded_at?: string
          request_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "matching_fallback_consents_preferred_contractor_id_fkey"
            columns: ["preferred_contractor_id"]
            isOneToOne: false
            referencedRelation: "contractors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "matching_fallback_consents_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: true
            referencedRelation: "service_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      messages: {
        Row: {
          content: string
          created_at: string
          id: string
          read_at: string | null
          sender_id: string
          sender_role: string
          service_request_id: string
        }
        Insert: {
          content: string
          created_at?: string
          id?: string
          read_at?: string | null
          sender_id: string
          sender_role: string
          service_request_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          read_at?: string | null
          sender_id?: string
          sender_role?: string
          service_request_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "messages_service_request_id_fkey"
            columns: ["service_request_id"]
            isOneToOne: false
            referencedRelation: "service_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      money_ach_attempts: {
        Row: {
          approved_by: string
          attempt_number: number
          bank_reference: string | null
          created_at: string
          created_by: string
          id: string
          item_id: string
          status: string
        }
        Insert: {
          approved_by: string
          attempt_number: number
          bank_reference?: string | null
          created_at?: string
          created_by: string
          id?: string
          item_id: string
          status?: string
        }
        Update: {
          approved_by?: string
          attempt_number?: number
          bank_reference?: string | null
          created_at?: string
          created_by?: string
          id?: string
          item_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "money_ach_attempts_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "money_ach_items"
            referencedColumns: ["id"]
          },
        ]
      }
      money_ach_batches: {
        Row: {
          approved_by: string
          bank_authorization_ref: string
          created_at: string
          created_by: string
          id: string
          period_end: string
          period_start: string
          reason: string
        }
        Insert: {
          approved_by: string
          bank_authorization_ref: string
          created_at?: string
          created_by: string
          id?: string
          period_end: string
          period_start: string
          reason: string
        }
        Update: {
          approved_by?: string
          bank_authorization_ref?: string
          created_at?: string
          created_by?: string
          id?: string
          period_end?: string
          period_start?: string
          reason?: string
        }
        Relationships: []
      }
      money_ach_events: {
        Row: {
          actor: string
          attempt_id: string
          business_key: string
          created_at: string
          evidence: string
          id: string
          previous_status: string
          status: string
        }
        Insert: {
          actor: string
          attempt_id: string
          business_key: string
          created_at?: string
          evidence: string
          id?: string
          previous_status: string
          status: string
        }
        Update: {
          actor?: string
          attempt_id?: string
          business_key?: string
          created_at?: string
          evidence?: string
          id?: string
          previous_status?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "money_ach_events_attempt_id_fkey"
            columns: ["attempt_id"]
            isOneToOne: false
            referencedRelation: "money_ach_attempts"
            referencedColumns: ["id"]
          },
        ]
      }
      money_ach_items: {
        Row: {
          amount: number
          bank_evidence_id: string
          batch_id: string
          confirmation_ref: string
          contractor_id: string
          created_at: string
          id: string
          obligation_id: string
          platform_fee: number
          platform_subsidy: number
          replaces_item_id: string | null
          service_retained: number
          snapshot_id: string
          tip_retained: number
        }
        Insert: {
          amount: number
          bank_evidence_id: string
          batch_id: string
          confirmation_ref: string
          contractor_id: string
          created_at?: string
          id?: string
          obligation_id: string
          platform_fee: number
          platform_subsidy?: number
          replaces_item_id?: string | null
          service_retained: number
          snapshot_id: string
          tip_retained: number
        }
        Update: {
          amount?: number
          bank_evidence_id?: string
          batch_id?: string
          confirmation_ref?: string
          contractor_id?: string
          created_at?: string
          id?: string
          obligation_id?: string
          platform_fee?: number
          platform_subsidy?: number
          replaces_item_id?: string | null
          service_retained?: number
          snapshot_id?: string
          tip_retained?: number
        }
        Relationships: [
          {
            foreignKeyName: "money_ach_items_bank_evidence_id_fkey"
            columns: ["bank_evidence_id"]
            isOneToOne: false
            referencedRelation: "vendor_compliance_evidence"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "money_ach_items_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "money_ach_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "money_ach_items_contractor_id_fkey"
            columns: ["contractor_id"]
            isOneToOne: false
            referencedRelation: "contractors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "money_ach_items_obligation_id_fkey"
            columns: ["obligation_id"]
            isOneToOne: false
            referencedRelation: "money_obligations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "money_ach_items_replaces_item_id_fkey"
            columns: ["replaces_item_id"]
            isOneToOne: true
            referencedRelation: "money_ach_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "money_ach_items_snapshot_id_fkey"
            columns: ["snapshot_id"]
            isOneToOne: false
            referencedRelation: "money_snapshots"
            referencedColumns: ["id"]
          },
        ]
      }
      money_ach_late_settlements: {
        Row: {
          amount: number
          approved_by: string
          attempt_id: string
          bank_reference: string
          created_at: string
          evidence: string
          id: string
          item_id: string
          obligation_id: string
          reason: string
          requested_by: string
        }
        Insert: {
          amount: number
          approved_by: string
          attempt_id: string
          bank_reference: string
          created_at?: string
          evidence: string
          id?: string
          item_id: string
          obligation_id: string
          reason: string
          requested_by: string
        }
        Update: {
          amount?: number
          approved_by?: string
          attempt_id?: string
          bank_reference?: string
          created_at?: string
          evidence?: string
          id?: string
          item_id?: string
          obligation_id?: string
          reason?: string
          requested_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "money_ach_late_settlements_attempt_id_fkey"
            columns: ["attempt_id"]
            isOneToOne: true
            referencedRelation: "money_ach_attempts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "money_ach_late_settlements_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "money_ach_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "money_ach_late_settlements_obligation_id_fkey"
            columns: ["obligation_id"]
            isOneToOne: false
            referencedRelation: "money_obligations"
            referencedColumns: ["id"]
          },
        ]
      }
      money_ach_withdrawals: {
        Row: {
          approved_by: string
          attempt_id: string
          created_at: string
          evidence: string
          id: string
          item_id: string
          previous_status: string
          reason: string
          requested_by: string
        }
        Insert: {
          approved_by: string
          attempt_id: string
          created_at?: string
          evidence: string
          id?: string
          item_id: string
          previous_status: string
          reason: string
          requested_by: string
        }
        Update: {
          approved_by?: string
          attempt_id?: string
          created_at?: string
          evidence?: string
          id?: string
          item_id?: string
          previous_status?: string
          reason?: string
          requested_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "money_ach_withdrawals_attempt_id_fkey"
            columns: ["attempt_id"]
            isOneToOne: true
            referencedRelation: "money_ach_attempts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "money_ach_withdrawals_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: true
            referencedRelation: "money_ach_items"
            referencedColumns: ["id"]
          },
        ]
      }
      money_authorities: {
        Row: {
          created_at: string
          granted_by: string
          reason: string
          user_id: string
        }
        Insert: {
          created_at?: string
          granted_by: string
          reason: string
          user_id: string
        }
        Update: {
          created_at?: string
          granted_by?: string
          reason?: string
          user_id?: string
        }
        Relationships: []
      }
      money_bank_line_dismissals: {
        Row: {
          actor: string
          created_at: string
          line_id: string
          reason: string
        }
        Insert: {
          actor: string
          created_at?: string
          line_id: string
          reason: string
        }
        Update: {
          actor?: string
          created_at?: string
          line_id?: string
          reason?: string
        }
        Relationships: [
          {
            foreignKeyName: "money_bank_line_dismissals_line_id_fkey"
            columns: ["line_id"]
            isOneToOne: true
            referencedRelation: "money_bank_statement_lines"
            referencedColumns: ["id"]
          },
        ]
      }
      money_bank_line_matches: {
        Row: {
          actor: string
          created_at: string
          how: string
          line_id: string
          movement: string
          reason: string | null
        }
        Insert: {
          actor: string
          created_at?: string
          how: string
          line_id: string
          movement: string
          reason?: string | null
        }
        Update: {
          actor?: string
          created_at?: string
          how?: string
          line_id?: string
          movement?: string
          reason?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "money_bank_line_matches_line_id_fkey"
            columns: ["line_id"]
            isOneToOne: true
            referencedRelation: "money_bank_statement_lines"
            referencedColumns: ["id"]
          },
        ]
      }
      money_bank_statement_closes: {
        Row: {
          approved_by: string
          created_at: string
          credit_total: number
          debit_total: number
          line_count: number
          reason: string
          requested_by: string
          statement_id: string
        }
        Insert: {
          approved_by: string
          created_at?: string
          credit_total: number
          debit_total: number
          line_count: number
          reason: string
          requested_by: string
          statement_id: string
        }
        Update: {
          approved_by?: string
          created_at?: string
          credit_total?: number
          debit_total?: number
          line_count?: number
          reason?: string
          requested_by?: string
          statement_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "money_bank_statement_closes_statement_id_fkey"
            columns: ["statement_id"]
            isOneToOne: true
            referencedRelation: "money_bank_statements"
            referencedColumns: ["id"]
          },
        ]
      }
      money_bank_statement_imports: {
        Row: {
          actor: string
          business_key: string
          content_hash: string
          created_at: string
          file_fingerprint: string | null
          id: string
          line_count: number
          statement_id: string
        }
        Insert: {
          actor: string
          business_key: string
          content_hash: string
          created_at?: string
          file_fingerprint?: string | null
          id?: string
          line_count: number
          statement_id: string
        }
        Update: {
          actor?: string
          business_key?: string
          content_hash?: string
          created_at?: string
          file_fingerprint?: string | null
          id?: string
          line_count?: number
          statement_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "money_bank_statement_imports_statement_id_fkey"
            columns: ["statement_id"]
            isOneToOne: false
            referencedRelation: "money_bank_statements"
            referencedColumns: ["id"]
          },
        ]
      }
      money_bank_statement_lines: {
        Row: {
          amount: number
          bank_reference: string
          created_at: string
          direction: string
          id: string
          import_id: string
          line_number: number
          posted_on: string
          statement_id: string
        }
        Insert: {
          amount: number
          bank_reference: string
          created_at?: string
          direction: string
          id?: string
          import_id: string
          line_number: number
          posted_on: string
          statement_id: string
        }
        Update: {
          amount?: number
          bank_reference?: string
          created_at?: string
          direction?: string
          id?: string
          import_id?: string
          line_number?: number
          posted_on?: string
          statement_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "money_bank_statement_lines_import_id_fkey"
            columns: ["import_id"]
            isOneToOne: false
            referencedRelation: "money_bank_statement_imports"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "money_bank_statement_lines_statement_id_fkey"
            columns: ["statement_id"]
            isOneToOne: false
            referencedRelation: "money_bank_statements"
            referencedColumns: ["id"]
          },
        ]
      }
      money_bank_statements: {
        Row: {
          created_at: string
          created_by: string
          id: string
          period_end: string
          period_start: string
        }
        Insert: {
          created_at?: string
          created_by: string
          id?: string
          period_end: string
          period_start: string
        }
        Update: {
          created_at?: string
          created_by?: string
          id?: string
          period_end?: string
          period_start?: string
        }
        Relationships: []
      }
      money_chargeback_resolutions: {
        Row: {
          actor: string
          approver: string
          created_at: string
          dispute_id: string
          reason: string
          service: number
          tax: number
          tip: number
        }
        Insert: {
          actor: string
          approver: string
          created_at?: string
          dispute_id: string
          reason: string
          service: number
          tax: number
          tip: number
        }
        Update: {
          actor?: string
          approver?: string
          created_at?: string
          dispute_id?: string
          reason?: string
          service?: number
          tax?: number
          tip?: number
        }
        Relationships: [
          {
            foreignKeyName: "money_chargeback_resolutions_dispute_id_fkey"
            columns: ["dispute_id"]
            isOneToOne: true
            referencedRelation: "money_disputes"
            referencedColumns: ["provider_id"]
          },
        ]
      }
      money_checkout_attempts: {
        Row: {
          amount: number
          attempt_number: number
          business_key: string
          checkout_url: string | null
          completed_at: string | null
          created_at: string
          currency: string
          customer_id: string
          expires_at: string
          failure_code: string | null
          id: string
          mode: string
          obligation_id: string
          provider_mode: string | null
          snapshot_id: string
          status: string
          stripe_idempotency_key: string
          stripe_payment_id: string | null
          stripe_session_id: string | null
        }
        Insert: {
          amount: number
          attempt_number?: number
          business_key: string
          checkout_url?: string | null
          completed_at?: string | null
          created_at?: string
          currency: string
          customer_id: string
          expires_at: string
          failure_code?: string | null
          id?: string
          mode: string
          obligation_id: string
          provider_mode?: string | null
          snapshot_id: string
          status?: string
          stripe_idempotency_key: string
          stripe_payment_id?: string | null
          stripe_session_id?: string | null
        }
        Update: {
          amount?: number
          attempt_number?: number
          business_key?: string
          checkout_url?: string | null
          completed_at?: string | null
          created_at?: string
          currency?: string
          customer_id?: string
          expires_at?: string
          failure_code?: string | null
          id?: string
          mode?: string
          obligation_id?: string
          provider_mode?: string | null
          snapshot_id?: string
          status?: string
          stripe_idempotency_key?: string
          stripe_payment_id?: string | null
          stripe_session_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "money_checkout_attempts_obligation_id_fkey"
            columns: ["obligation_id"]
            isOneToOne: false
            referencedRelation: "money_obligations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "money_checkout_attempts_snapshot_id_fkey"
            columns: ["snapshot_id"]
            isOneToOne: false
            referencedRelation: "money_snapshots"
            referencedColumns: ["id"]
          },
        ]
      }
      money_commercial_sources: {
        Row: {
          created_at: string
          evidence: Json
          reviewed_terms: Json
          snapshot_id: string
          source_hash: string
          source_kind: string
        }
        Insert: {
          created_at?: string
          evidence: Json
          reviewed_terms: Json
          snapshot_id: string
          source_hash: string
          source_kind: string
        }
        Update: {
          created_at?: string
          evidence?: Json
          reviewed_terms?: Json
          snapshot_id?: string
          source_hash?: string
          source_kind?: string
        }
        Relationships: [
          {
            foreignKeyName: "money_commercial_sources_snapshot_id_fkey"
            columns: ["snapshot_id"]
            isOneToOne: true
            referencedRelation: "money_snapshots"
            referencedColumns: ["id"]
          },
        ]
      }
      money_completion_evidence: {
        Row: {
          confirmed_at: string
          created_at: string
          homeowner_id: string
          obligation_id: string
          source_ref: string
        }
        Insert: {
          confirmed_at: string
          created_at?: string
          homeowner_id: string
          obligation_id: string
          source_ref: string
        }
        Update: {
          confirmed_at?: string
          created_at?: string
          homeowner_id?: string
          obligation_id?: string
          source_ref?: string
        }
        Relationships: [
          {
            foreignKeyName: "money_completion_evidence_obligation_id_fkey"
            columns: ["obligation_id"]
            isOneToOne: true
            referencedRelation: "money_obligations"
            referencedColumns: ["id"]
          },
        ]
      }
      money_dispute_events: {
        Row: {
          created_at: string
          dispute_id: string
          event_id: string
          state: string
        }
        Insert: {
          created_at?: string
          dispute_id: string
          event_id: string
          state: string
        }
        Update: {
          created_at?: string
          dispute_id?: string
          event_id?: string
          state?: string
        }
        Relationships: [
          {
            foreignKeyName: "money_dispute_events_dispute_id_fkey"
            columns: ["dispute_id"]
            isOneToOne: false
            referencedRelation: "money_disputes"
            referencedColumns: ["provider_id"]
          },
          {
            foreignKeyName: "money_dispute_events_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: true
            referencedRelation: "money_webhook_events"
            referencedColumns: ["event_id"]
          },
        ]
      }
      money_disputes: {
        Row: {
          amount: number
          created_at: string
          obligation_id: string
          payment_id: string
          provider_id: string
          status: string
        }
        Insert: {
          amount: number
          created_at?: string
          obligation_id: string
          payment_id: string
          provider_id: string
          status: string
        }
        Update: {
          amount?: number
          created_at?: string
          obligation_id?: string
          payment_id?: string
          provider_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "money_disputes_obligation_id_fkey"
            columns: ["obligation_id"]
            isOneToOne: false
            referencedRelation: "money_obligations"
            referencedColumns: ["id"]
          },
        ]
      }
      money_event_exclusions: {
        Row: {
          actor: string
          approver: string
          created_at: string
          event_id: string
          evidence: string
          reason: string
        }
        Insert: {
          actor: string
          approver: string
          created_at?: string
          event_id: string
          evidence: string
          reason: string
        }
        Update: {
          actor?: string
          approver?: string
          created_at?: string
          event_id?: string
          evidence?: string
          reason?: string
        }
        Relationships: [
          {
            foreignKeyName: "money_event_exclusions_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: true
            referencedRelation: "money_webhook_events"
            referencedColumns: ["event_id"]
          },
        ]
      }
      money_event_replays: {
        Row: {
          actor: string
          created_at: string
          event_id: string
          id: string
          reason: string
        }
        Insert: {
          actor: string
          created_at?: string
          event_id: string
          id?: string
          reason: string
        }
        Update: {
          actor?: string
          created_at?: string
          event_id?: string
          id?: string
          reason?: string
        }
        Relationships: [
          {
            foreignKeyName: "money_event_replays_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "money_webhook_events"
            referencedColumns: ["event_id"]
          },
        ]
      }
      money_hold_resolutions: {
        Row: {
          actor: string
          created_at: string
          evidence: string
          hold_id: string
          reason: string
        }
        Insert: {
          actor: string
          created_at?: string
          evidence: string
          hold_id: string
          reason: string
        }
        Update: {
          actor?: string
          created_at?: string
          evidence?: string
          hold_id?: string
          reason?: string
        }
        Relationships: [
          {
            foreignKeyName: "money_hold_resolutions_hold_id_fkey"
            columns: ["hold_id"]
            isOneToOne: true
            referencedRelation: "money_holds"
            referencedColumns: ["id"]
          },
        ]
      }
      money_holds: {
        Row: {
          actor: string
          business_key: string
          created_at: string
          evidence: string
          id: string
          obligation_id: string
          reason: string
        }
        Insert: {
          actor: string
          business_key: string
          created_at?: string
          evidence: string
          id?: string
          obligation_id: string
          reason: string
        }
        Update: {
          actor?: string
          business_key?: string
          created_at?: string
          evidence?: string
          id?: string
          obligation_id?: string
          reason?: string
        }
        Relationships: [
          {
            foreignKeyName: "money_holds_obligation_id_fkey"
            columns: ["obligation_id"]
            isOneToOne: false
            referencedRelation: "money_obligations"
            referencedColumns: ["id"]
          },
        ]
      }
      money_journals: {
        Row: {
          business_key: string
          created_at: string
          evidence: string
          id: string
          kind: string
          lines: Json
          obligation_id: string
        }
        Insert: {
          business_key: string
          created_at?: string
          evidence: string
          id?: string
          kind: string
          lines: Json
          obligation_id: string
        }
        Update: {
          business_key?: string
          created_at?: string
          evidence?: string
          id?: string
          kind?: string
          lines?: Json
          obligation_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "money_journals_obligation_id_fkey"
            columns: ["obligation_id"]
            isOneToOne: false
            referencedRelation: "money_obligations"
            referencedColumns: ["id"]
          },
        ]
      }
      money_lifecycle_confirmations: {
        Row: {
          confirmed_at: string
          contractor_id: string
          created_at: string
          homeowner_id: string
          id: string
          request_id: string
        }
        Insert: {
          confirmed_at: string
          contractor_id: string
          created_at?: string
          homeowner_id: string
          id?: string
          request_id: string
        }
        Update: {
          confirmed_at?: string
          contractor_id?: string
          created_at?: string
          homeowner_id?: string
          id?: string
          request_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "money_lifecycle_confirmations_contractor_id_fkey"
            columns: ["contractor_id"]
            isOneToOne: false
            referencedRelation: "contractors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "money_lifecycle_confirmations_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "service_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      money_obligations: {
        Row: {
          captured: number
          contractor_id: string
          created_at: string
          current_snapshot_id: string | null
          customer_id: string
          dispute_open: boolean
          id: string
          reconciliation_open: boolean
          refunded_service: number
          refunded_tax: number
          refunded_tip: number
          service_request_id: string
        }
        Insert: {
          captured?: number
          contractor_id: string
          created_at?: string
          current_snapshot_id?: string | null
          customer_id: string
          dispute_open?: boolean
          id?: string
          reconciliation_open?: boolean
          refunded_service?: number
          refunded_tax?: number
          refunded_tip?: number
          service_request_id: string
        }
        Update: {
          captured?: number
          contractor_id?: string
          created_at?: string
          current_snapshot_id?: string | null
          customer_id?: string
          dispute_open?: boolean
          id?: string
          reconciliation_open?: boolean
          refunded_service?: number
          refunded_tax?: number
          refunded_tip?: number
          service_request_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "money_current_snapshot_fk"
            columns: ["current_snapshot_id"]
            isOneToOne: false
            referencedRelation: "money_snapshots"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "money_obligations_contractor_id_fkey"
            columns: ["contractor_id"]
            isOneToOne: false
            referencedRelation: "contractors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "money_obligations_service_request_id_fkey"
            columns: ["service_request_id"]
            isOneToOne: true
            referencedRelation: "service_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      money_operation_refund_sources: {
        Row: {
          assessment_hash: string
          authorization_id: string
          created_at: string
          id: string
          obligation_id: string
          operation_id: string
          payment_id: string
          refund_percent: number
          service: number
          target_service: number
          target_tax: number
          target_tip: number
          tax: number
          tip: number
        }
        Insert: {
          assessment_hash: string
          authorization_id: string
          created_at?: string
          id?: string
          obligation_id: string
          operation_id: string
          payment_id: string
          refund_percent: number
          service: number
          target_service: number
          target_tax: number
          target_tip: number
          tax: number
          tip: number
        }
        Update: {
          assessment_hash?: string
          authorization_id?: string
          created_at?: string
          id?: string
          obligation_id?: string
          operation_id?: string
          payment_id?: string
          refund_percent?: number
          service?: number
          target_service?: number
          target_tax?: number
          target_tip?: number
          tax?: number
          tip?: number
        }
        Relationships: [
          {
            foreignKeyName: "money_operation_refund_sources_authorization_id_fkey"
            columns: ["authorization_id"]
            isOneToOne: true
            referencedRelation: "money_refund_authorizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "money_operation_refund_sources_obligation_id_fkey"
            columns: ["obligation_id"]
            isOneToOne: false
            referencedRelation: "money_obligations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "money_operation_refund_sources_operation_id_fkey"
            columns: ["operation_id"]
            isOneToOne: false
            referencedRelation: "job_operations"
            referencedColumns: ["id"]
          },
        ]
      }
      money_payout_recoveries: {
        Row: {
          amount: number
          approved_by: string
          business_key: string
          contractor_id: string
          created_at: string
          evidence: string
          id: string
          kind: string
          obligation_id: string
          owed_before: number
          reason: string
          requested_by: string
        }
        Insert: {
          amount: number
          approved_by: string
          business_key: string
          contractor_id: string
          created_at?: string
          evidence: string
          id?: string
          kind: string
          obligation_id: string
          owed_before: number
          reason: string
          requested_by: string
        }
        Update: {
          amount?: number
          approved_by?: string
          business_key?: string
          contractor_id?: string
          created_at?: string
          evidence?: string
          id?: string
          kind?: string
          obligation_id?: string
          owed_before?: number
          reason?: string
          requested_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "money_payout_recoveries_contractor_id_fkey"
            columns: ["contractor_id"]
            isOneToOne: false
            referencedRelation: "contractors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "money_payout_recoveries_obligation_id_fkey"
            columns: ["obligation_id"]
            isOneToOne: false
            referencedRelation: "money_obligations"
            referencedColumns: ["id"]
          },
        ]
      }
      money_provider_replacement_decisions: {
        Row: {
          actor_id: string
          created_at: string
          decision_key: string
          id: string
          matching_evidence: Json
          operation_id: string
          outcome: string
          reason: string
        }
        Insert: {
          actor_id: string
          created_at?: string
          decision_key: string
          id?: string
          matching_evidence: Json
          operation_id: string
          outcome: string
          reason: string
        }
        Update: {
          actor_id?: string
          created_at?: string
          decision_key?: string
          id?: string
          matching_evidence?: Json
          operation_id?: string
          outcome?: string
          reason?: string
        }
        Relationships: [
          {
            foreignKeyName: "money_provider_replacement_decisions_operation_id_fkey"
            columns: ["operation_id"]
            isOneToOne: false
            referencedRelation: "job_operations"
            referencedColumns: ["id"]
          },
        ]
      }
      money_quote_contexts: {
        Row: {
          context: Json
          created_at: string
          quote_id: string
        }
        Insert: {
          context: Json
          created_at?: string
          quote_id: string
        }
        Update: {
          context?: Json
          created_at?: string
          quote_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "money_quote_contexts_quote_id_fkey"
            columns: ["quote_id"]
            isOneToOne: true
            referencedRelation: "request_quotes"
            referencedColumns: ["id"]
          },
        ]
      }
      money_readback_entries: {
        Row: {
          actor: string
          created_at: string
          observation_id: string
        }
        Insert: {
          actor: string
          created_at?: string
          observation_id: string
        }
        Update: {
          actor?: string
          created_at?: string
          observation_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "money_readback_entries_observation_id_fkey"
            columns: ["observation_id"]
            isOneToOne: true
            referencedRelation: "money_reconciliation"
            referencedColumns: ["id"]
          },
        ]
      }
      money_reconciliation: {
        Row: {
          created_at: string
          currency: string
          evidence: string
          expected: number
          id: string
          obligation_id: string
          observation_key: string
          observation_sequence: number
          observed: number
        }
        Insert: {
          created_at?: string
          currency: string
          evidence: string
          expected: number
          id?: string
          obligation_id: string
          observation_key: string
          observation_sequence?: never
          observed: number
        }
        Update: {
          created_at?: string
          currency?: string
          evidence?: string
          expected?: number
          id?: string
          obligation_id?: string
          observation_key?: string
          observation_sequence?: never
          observed?: number
        }
        Relationships: [
          {
            foreignKeyName: "money_reconciliation_obligation_id_fkey"
            columns: ["obligation_id"]
            isOneToOne: false
            referencedRelation: "money_obligations"
            referencedColumns: ["id"]
          },
        ]
      }
      money_reconciliation_resolutions: {
        Row: {
          actor: string
          approver: string
          created_at: string
          id: string
          observation_id: string
          reason: string
        }
        Insert: {
          actor: string
          approver: string
          created_at?: string
          id?: string
          observation_id: string
          reason: string
        }
        Update: {
          actor?: string
          approver?: string
          created_at?: string
          id?: string
          observation_id?: string
          reason?: string
        }
        Relationships: [
          {
            foreignKeyName: "money_reconciliation_resolutions_observation_id_fkey"
            columns: ["observation_id"]
            isOneToOne: true
            referencedRelation: "money_reconciliation"
            referencedColumns: ["id"]
          },
        ]
      }
      money_recurring_occurrence_identities: {
        Row: {
          created_at: string
          frequency: string
          id: string
          obligation_id: string
          occurrence_key: string
          occurrence_request_id: string
          scheduled_at: string
          snapshot_id: string
          source_hash: string
          template_request_id: string
        }
        Insert: {
          created_at?: string
          frequency: string
          id?: string
          obligation_id: string
          occurrence_key: string
          occurrence_request_id: string
          scheduled_at: string
          snapshot_id: string
          source_hash: string
          template_request_id: string
        }
        Update: {
          created_at?: string
          frequency?: string
          id?: string
          obligation_id?: string
          occurrence_key?: string
          occurrence_request_id?: string
          scheduled_at?: string
          snapshot_id?: string
          source_hash?: string
          template_request_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "money_recurring_occurrence_identitie_occurrence_request_id_fkey"
            columns: ["occurrence_request_id"]
            isOneToOne: true
            referencedRelation: "service_requests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "money_recurring_occurrence_identities_obligation_id_fkey"
            columns: ["obligation_id"]
            isOneToOne: true
            referencedRelation: "money_obligations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "money_recurring_occurrence_identities_snapshot_id_fkey"
            columns: ["snapshot_id"]
            isOneToOne: true
            referencedRelation: "money_snapshots"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "money_recurring_occurrence_identities_template_request_id_fkey"
            columns: ["template_request_id"]
            isOneToOne: false
            referencedRelation: "service_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      money_refund_attempt_events: {
        Row: {
          amount: number
          authorization_id: string
          created_at: string
          id: string
          provider_reference: string
          status: string
        }
        Insert: {
          amount: number
          authorization_id: string
          created_at?: string
          id?: string
          provider_reference: string
          status: string
        }
        Update: {
          amount?: number
          authorization_id?: string
          created_at?: string
          id?: string
          provider_reference?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "money_refund_attempt_events_authorization_id_fkey"
            columns: ["authorization_id"]
            isOneToOne: false
            referencedRelation: "money_refund_attempts"
            referencedColumns: ["authorization_id"]
          },
        ]
      }
      money_refund_attempts: {
        Row: {
          amount: number
          authorization_id: string
          created_at: string
          idempotency_key: string
          payment_id: string
          prepared_at: string | null
          provider_reference: string | null
          status: string
        }
        Insert: {
          amount: number
          authorization_id: string
          created_at?: string
          idempotency_key: string
          payment_id: string
          prepared_at?: string | null
          provider_reference?: string | null
          status?: string
        }
        Update: {
          amount?: number
          authorization_id?: string
          created_at?: string
          idempotency_key?: string
          payment_id?: string
          prepared_at?: string | null
          provider_reference?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "money_refund_attempts_authorization_id_fkey"
            columns: ["authorization_id"]
            isOneToOne: true
            referencedRelation: "money_refund_authorizations"
            referencedColumns: ["id"]
          },
        ]
      }
      money_refund_authorizations: {
        Row: {
          approved_by: string
          business_key: string
          created_at: string
          created_by: string
          id: string
          obligation_id: string
          payment_id: string
          policy_evidence: string
          reason: string
          service: number
          tax: number
          tip: number
        }
        Insert: {
          approved_by: string
          business_key: string
          created_at?: string
          created_by: string
          id?: string
          obligation_id: string
          payment_id: string
          policy_evidence: string
          reason: string
          service: number
          tax: number
          tip: number
        }
        Update: {
          approved_by?: string
          business_key?: string
          created_at?: string
          created_by?: string
          id?: string
          obligation_id?: string
          payment_id?: string
          policy_evidence?: string
          reason?: string
          service?: number
          tax?: number
          tip?: number
        }
        Relationships: [
          {
            foreignKeyName: "money_refund_authorizations_obligation_id_fkey"
            columns: ["obligation_id"]
            isOneToOne: false
            referencedRelation: "money_obligations"
            referencedColumns: ["id"]
          },
        ]
      }
      money_refund_late_failures: {
        Row: {
          amount: number
          approved_by: string
          authorization_id: string
          created_at: string
          evidence: string
          failed_reference: string
          obligation_id: string
          readback_id: string
          reason: string
          requested_by: string
        }
        Insert: {
          amount: number
          approved_by: string
          authorization_id: string
          created_at?: string
          evidence: string
          failed_reference: string
          obligation_id: string
          readback_id: string
          reason: string
          requested_by: string
        }
        Update: {
          amount?: number
          approved_by?: string
          authorization_id?: string
          created_at?: string
          evidence?: string
          failed_reference?: string
          obligation_id?: string
          readback_id?: string
          reason?: string
          requested_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "money_refund_late_failures_authorization_id_fkey"
            columns: ["authorization_id"]
            isOneToOne: false
            referencedRelation: "money_refund_attempts"
            referencedColumns: ["authorization_id"]
          },
          {
            foreignKeyName: "money_refund_late_failures_obligation_id_fkey"
            columns: ["obligation_id"]
            isOneToOne: false
            referencedRelation: "money_obligations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "money_refund_late_failures_readback_id_fkey"
            columns: ["readback_id"]
            isOneToOne: true
            referencedRelation: "money_refund_readbacks"
            referencedColumns: ["id"]
          },
        ]
      }
      money_refund_readbacks: {
        Row: {
          actor: string
          authorization_id: string
          created_at: string
          found: boolean
          id: string
          provider_reference: string | null
          provider_status: string | null
          readback_sequence: number
        }
        Insert: {
          actor: string
          authorization_id: string
          created_at?: string
          found: boolean
          id?: string
          provider_reference?: string | null
          provider_status?: string | null
          readback_sequence?: never
        }
        Update: {
          actor?: string
          authorization_id?: string
          created_at?: string
          found?: boolean
          id?: string
          provider_reference?: string | null
          provider_status?: string | null
          readback_sequence?: never
        }
        Relationships: [
          {
            foreignKeyName: "money_refund_readbacks_authorization_id_fkey"
            columns: ["authorization_id"]
            isOneToOne: false
            referencedRelation: "money_refund_attempts"
            referencedColumns: ["authorization_id"]
          },
        ]
      }
      money_refund_reissues: {
        Row: {
          actor: string
          approved_by: string | null
          authorization_id: string
          created_at: string
          failed_reference: string | null
          generation: number
          id: string
          idempotency_key: string
          previous_key: string
          readback_id: string
          reason: string
        }
        Insert: {
          actor: string
          approved_by?: string | null
          authorization_id: string
          created_at?: string
          failed_reference?: string | null
          generation: number
          id?: string
          idempotency_key: string
          previous_key: string
          readback_id: string
          reason: string
        }
        Update: {
          actor?: string
          approved_by?: string | null
          authorization_id?: string
          created_at?: string
          failed_reference?: string | null
          generation?: number
          id?: string
          idempotency_key?: string
          previous_key?: string
          readback_id?: string
          reason?: string
        }
        Relationships: [
          {
            foreignKeyName: "money_refund_reissues_authorization_id_fkey"
            columns: ["authorization_id"]
            isOneToOne: false
            referencedRelation: "money_refund_attempts"
            referencedColumns: ["authorization_id"]
          },
          {
            foreignKeyName: "money_refund_reissues_readback_id_fkey"
            columns: ["readback_id"]
            isOneToOne: true
            referencedRelation: "money_refund_readbacks"
            referencedColumns: ["id"]
          },
        ]
      }
      money_refund_releases: {
        Row: {
          amount: number
          approved_by: string
          authorization_id: string
          created_at: string
          evidence: string
          failed_reference: string
          obligation_id: string
          readback_id: string
          reason: string
          requested_by: string
        }
        Insert: {
          amount: number
          approved_by: string
          authorization_id: string
          created_at?: string
          evidence: string
          failed_reference: string
          obligation_id: string
          readback_id: string
          reason: string
          requested_by: string
        }
        Update: {
          amount?: number
          approved_by?: string
          authorization_id?: string
          created_at?: string
          evidence?: string
          failed_reference?: string
          obligation_id?: string
          readback_id?: string
          reason?: string
          requested_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "money_refund_releases_authorization_id_fkey"
            columns: ["authorization_id"]
            isOneToOne: true
            referencedRelation: "money_refund_attempts"
            referencedColumns: ["authorization_id"]
          },
          {
            foreignKeyName: "money_refund_releases_obligation_id_fkey"
            columns: ["obligation_id"]
            isOneToOne: false
            referencedRelation: "money_obligations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "money_refund_releases_readback_id_fkey"
            columns: ["readback_id"]
            isOneToOne: true
            referencedRelation: "money_refund_readbacks"
            referencedColumns: ["id"]
          },
        ]
      }
      money_refund_resettlements: {
        Row: {
          authorization_id: string
          created_at: string
          event_id: string
          failed_reference: string
          provider_ref: string
        }
        Insert: {
          authorization_id: string
          created_at?: string
          event_id: string
          failed_reference: string
          provider_ref: string
        }
        Update: {
          authorization_id?: string
          created_at?: string
          event_id?: string
          failed_reference?: string
          provider_ref?: string
        }
        Relationships: [
          {
            foreignKeyName: "money_refund_resettlements_authorization_id_fkey"
            columns: ["authorization_id"]
            isOneToOne: false
            referencedRelation: "money_refund_attempts"
            referencedColumns: ["authorization_id"]
          },
          {
            foreignKeyName: "money_refund_resettlements_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: true
            referencedRelation: "money_webhook_events"
            referencedColumns: ["event_id"]
          },
          {
            foreignKeyName: "money_refund_resettlements_failed_reference_fkey"
            columns: ["failed_reference"]
            isOneToOne: true
            referencedRelation: "money_refund_late_failures"
            referencedColumns: ["failed_reference"]
          },
        ]
      }
      money_refunds: {
        Row: {
          authorization_id: string
          created_at: string
          event_id: string
          provider_ref: string
        }
        Insert: {
          authorization_id: string
          created_at?: string
          event_id: string
          provider_ref: string
        }
        Update: {
          authorization_id?: string
          created_at?: string
          event_id?: string
          provider_ref?: string
        }
        Relationships: [
          {
            foreignKeyName: "money_refunds_authorization_id_fkey"
            columns: ["authorization_id"]
            isOneToOne: true
            referencedRelation: "money_refund_authorizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "money_refunds_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "money_webhook_events"
            referencedColumns: ["event_id"]
          },
        ]
      }
      money_repayment_reversals: {
        Row: {
          amount: number
          approved_by: string
          business_key: string
          contractor_id: string
          created_at: string
          evidence: string
          id: string
          obligation_id: string
          reason: string
          requested_by: string
          returnable_before: number
        }
        Insert: {
          amount: number
          approved_by: string
          business_key: string
          contractor_id: string
          created_at?: string
          evidence: string
          id?: string
          obligation_id: string
          reason: string
          requested_by: string
          returnable_before: number
        }
        Update: {
          amount?: number
          approved_by?: string
          business_key?: string
          contractor_id?: string
          created_at?: string
          evidence?: string
          id?: string
          obligation_id?: string
          reason?: string
          requested_by?: string
          returnable_before?: number
        }
        Relationships: [
          {
            foreignKeyName: "money_repayment_reversals_contractor_id_fkey"
            columns: ["contractor_id"]
            isOneToOne: false
            referencedRelation: "contractors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "money_repayment_reversals_obligation_id_fkey"
            columns: ["obligation_id"]
            isOneToOne: false
            referencedRelation: "money_obligations"
            referencedColumns: ["id"]
          },
        ]
      }
      money_replacement_reconciliations: {
        Row: {
          approved_by: string
          captured: number
          created_at: string
          created_by: string
          id: string
          obligation_id: string
          operation_id: string
          original_contractor_id: string
          reason: string
          replacement_contractor_id: string
          replacement_decision_id: string
          snapshot_id: string
          source_hash: string
        }
        Insert: {
          approved_by: string
          captured: number
          created_at?: string
          created_by: string
          id?: string
          obligation_id: string
          operation_id: string
          original_contractor_id: string
          reason: string
          replacement_contractor_id: string
          replacement_decision_id: string
          snapshot_id: string
          source_hash: string
        }
        Update: {
          approved_by?: string
          captured?: number
          created_at?: string
          created_by?: string
          id?: string
          obligation_id?: string
          operation_id?: string
          original_contractor_id?: string
          reason?: string
          replacement_contractor_id?: string
          replacement_decision_id?: string
          snapshot_id?: string
          source_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "money_replacement_reconciliation_replacement_contractor_id_fkey"
            columns: ["replacement_contractor_id"]
            isOneToOne: false
            referencedRelation: "contractors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "money_replacement_reconciliations_obligation_id_fkey"
            columns: ["obligation_id"]
            isOneToOne: false
            referencedRelation: "money_obligations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "money_replacement_reconciliations_operation_id_fkey"
            columns: ["operation_id"]
            isOneToOne: true
            referencedRelation: "job_operations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "money_replacement_reconciliations_original_contractor_id_fkey"
            columns: ["original_contractor_id"]
            isOneToOne: false
            referencedRelation: "contractors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "money_replacement_reconciliations_replacement_decision_id_fkey"
            columns: ["replacement_decision_id"]
            isOneToOne: true
            referencedRelation: "money_provider_replacement_decisions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "money_replacement_reconciliations_snapshot_id_fkey"
            columns: ["snapshot_id"]
            isOneToOne: false
            referencedRelation: "money_snapshots"
            referencedColumns: ["id"]
          },
        ]
      }
      money_review_approvals: {
        Row: {
          approved_by: string
          command_hash: string
          created_at: string
          id: string
          reason: string
          requested_by: string
        }
        Insert: {
          approved_by: string
          command_hash: string
          created_at?: string
          id?: string
          reason: string
          requested_by: string
        }
        Update: {
          approved_by?: string
          command_hash?: string
          created_at?: string
          id?: string
          reason?: string
          requested_by?: string
        }
        Relationships: []
      }
      money_review_executions: {
        Row: {
          actor: string
          approver: string
          created_at: string
          request_id: string
        }
        Insert: {
          actor: string
          approver: string
          created_at?: string
          request_id: string
        }
        Update: {
          actor?: string
          approver?: string
          created_at?: string
          request_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "money_review_executions_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: true
            referencedRelation: "money_review_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      money_review_request_approvals: {
        Row: {
          approval_id: string
          approved_by: string
          created_at: string
          reason: string
          request_id: string
        }
        Insert: {
          approval_id: string
          approved_by: string
          created_at?: string
          reason: string
          request_id: string
        }
        Update: {
          approval_id?: string
          approved_by?: string
          created_at?: string
          reason?: string
          request_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "money_review_request_approvals_approval_id_fkey"
            columns: ["approval_id"]
            isOneToOne: false
            referencedRelation: "money_review_approvals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "money_review_request_approvals_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "money_review_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      money_review_requests: {
        Row: {
          business_key: string
          command: Json
          command_hash: string
          created_at: string
          evidence: string | null
          id: string
          obligation_id: string | null
          operation: string
          reason: string
          requested_by: string
          subject: string
          terms: Json | null
        }
        Insert: {
          business_key: string
          command: Json
          command_hash: string
          created_at?: string
          evidence?: string | null
          id?: string
          obligation_id?: string | null
          operation: string
          reason: string
          requested_by: string
          subject: string
          terms?: Json | null
        }
        Update: {
          business_key?: string
          command?: Json
          command_hash?: string
          created_at?: string
          evidence?: string | null
          id?: string
          obligation_id?: string | null
          operation?: string
          reason?: string
          requested_by?: string
          subject?: string
          terms?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "money_review_requests_obligation_id_fkey"
            columns: ["obligation_id"]
            isOneToOne: false
            referencedRelation: "money_obligations"
            referencedColumns: ["id"]
          },
        ]
      }
      money_snapshot_promotions: {
        Row: {
          commission: number
          commission_base: number
          commission_rate_bps: number
          created_at: string
          discount: number
          funding: string
          platform_subsidy: number
          redemption_id: string
          snapshot_id: string
        }
        Insert: {
          commission: number
          commission_base: number
          commission_rate_bps: number
          created_at?: string
          discount: number
          funding: string
          platform_subsidy: number
          redemption_id: string
          snapshot_id: string
        }
        Update: {
          commission?: number
          commission_base?: number
          commission_rate_bps?: number
          created_at?: string
          discount?: number
          funding?: string
          platform_subsidy?: number
          redemption_id?: string
          snapshot_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "money_snapshot_promotions_snapshot_id_fkey"
            columns: ["snapshot_id"]
            isOneToOne: true
            referencedRelation: "money_snapshots"
            referencedColumns: ["id"]
          },
        ]
      }
      money_snapshots: {
        Row: {
          addons: number
          adjustment: number
          approved_by: string
          commission_rate_bps: number
          created_at: string
          created_by: string
          currency: string
          deposit: number
          discount: number
          expires_at: string
          id: string
          invoice_number: string
          obligation_id: string
          policy_version: string
          promotion_terms: string | null
          reason: string
          revision: number
          service: number
          source_version: string
          subtotal: number
          tax: number
          tax_evidence: string
          tip: number
          total: number
        }
        Insert: {
          addons: number
          adjustment: number
          approved_by: string
          commission_rate_bps: number
          created_at?: string
          created_by: string
          currency: string
          deposit: number
          discount: number
          expires_at: string
          id?: string
          invoice_number?: string
          obligation_id: string
          policy_version: string
          promotion_terms?: string | null
          reason: string
          revision: number
          service: number
          source_version: string
          subtotal: number
          tax: number
          tax_evidence: string
          tip: number
          total: number
        }
        Update: {
          addons?: number
          adjustment?: number
          approved_by?: string
          commission_rate_bps?: number
          created_at?: string
          created_by?: string
          currency?: string
          deposit?: number
          discount?: number
          expires_at?: string
          id?: string
          invoice_number?: string
          obligation_id?: string
          policy_version?: string
          promotion_terms?: string | null
          reason?: string
          revision?: number
          service?: number
          source_version?: string
          subtotal?: number
          tax?: number
          tax_evidence?: string
          tip?: number
          total?: number
        }
        Relationships: [
          {
            foreignKeyName: "money_snapshots_obligation_id_fkey"
            columns: ["obligation_id"]
            isOneToOne: false
            referencedRelation: "money_obligations"
            referencedColumns: ["id"]
          },
        ]
      }
      money_webhook_events: {
        Row: {
          attempt_count: number
          event_id: string
          event_type: string
          last_error: string | null
          next_retry_at: string | null
          payload: Json
          processed_at: string | null
          received_at: string
          status: string
        }
        Insert: {
          attempt_count?: number
          event_id: string
          event_type: string
          last_error?: string | null
          next_retry_at?: string | null
          payload: Json
          processed_at?: string | null
          received_at?: string
          status?: string
        }
        Update: {
          attempt_count?: number
          event_id?: string
          event_type?: string
          last_error?: string | null
          next_retry_at?: string | null
          payload?: Json
          processed_at?: string | null
          received_at?: string
          status?: string
        }
        Relationships: []
      }
      notifications: {
        Row: {
          body: string | null
          created_at: string
          id: string
          link: string | null
          read_at: string | null
          related_contractor_id: string | null
          related_request_id: string | null
          severity: string
          title: string
          type: string
          user_id: string
        }
        Insert: {
          body?: string | null
          created_at?: string
          id?: string
          link?: string | null
          read_at?: string | null
          related_contractor_id?: string | null
          related_request_id?: string | null
          severity?: string
          title: string
          type: string
          user_id: string
        }
        Update: {
          body?: string | null
          created_at?: string
          id?: string
          link?: string | null
          read_at?: string | null
          related_contractor_id?: string | null
          related_request_id?: string | null
          severity?: string
          title?: string
          type?: string
          user_id?: string
        }
        Relationships: []
      }
      package_addons: {
        Row: {
          created_at: string
          description: string | null
          frequencies: string[]
          id: string
          is_offered: boolean
          is_required: boolean
          max_quantity: number
          min_quantity: number
          name: string | null
          package_id: string
          price: number
          price_kind: string
          price_max: number | null
          sort_order: number
          template_addon_id: string | null
          unit_label: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          frequencies?: string[]
          id?: string
          is_offered?: boolean
          is_required?: boolean
          max_quantity?: number
          min_quantity?: number
          name?: string | null
          package_id: string
          price?: number
          price_kind?: string
          price_max?: number | null
          sort_order?: number
          template_addon_id?: string | null
          unit_label?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          frequencies?: string[]
          id?: string
          is_offered?: boolean
          is_required?: boolean
          max_quantity?: number
          min_quantity?: number
          name?: string | null
          package_id?: string
          price?: number
          price_kind?: string
          price_max?: number | null
          sort_order?: number
          template_addon_id?: string | null
          unit_label?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "package_addons_package_id_fkey"
            columns: ["package_id"]
            isOneToOne: false
            referencedRelation: "vendor_packages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "package_addons_template_addon_id_fkey"
            columns: ["template_addon_id"]
            isOneToOne: false
            referencedRelation: "pricing_template_addons"
            referencedColumns: ["id"]
          },
        ]
      }
      package_promotions: {
        Row: {
          created_at: string
          ends_at: string
          fixed_price: number | null
          id: string
          is_enabled: boolean
          label: string | null
          package_id: string
          percent_off: number | null
          promotion_type: string
          starts_at: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          ends_at: string
          fixed_price?: number | null
          id?: string
          is_enabled?: boolean
          label?: string | null
          package_id: string
          percent_off?: number | null
          promotion_type: string
          starts_at: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          ends_at?: string
          fixed_price?: number | null
          id?: string
          is_enabled?: boolean
          label?: string | null
          package_id?: string
          percent_off?: number | null
          promotion_type?: string
          starts_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "package_promotions_package_id_fkey"
            columns: ["package_id"]
            isOneToOne: false
            referencedRelation: "vendor_packages"
            referencedColumns: ["id"]
          },
        ]
      }
      package_qualifying_questions: {
        Row: {
          created_at: string
          id: string
          input_type: string
          is_required: boolean
          options: Json | null
          package_id: string
          question_key: string
          question_label: string
          sort_order: number
          unit: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          input_type?: string
          is_required?: boolean
          options?: Json | null
          package_id: string
          question_key: string
          question_label: string
          sort_order?: number
          unit?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          input_type?: string
          is_required?: boolean
          options?: Json | null
          package_id?: string
          question_key?: string
          question_label?: string
          sort_order?: number
          unit?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "package_qualifying_questions_package_id_fkey"
            columns: ["package_id"]
            isOneToOne: false
            referencedRelation: "vendor_packages"
            referencedColumns: ["id"]
          },
        ]
      }
      package_tiers: {
        Row: {
          created_at: string
          frequency: string
          id: string
          includes: string[]
          name: string
          package_id: string
          price: number
          price_kind: string | null
          price_max: number | null
          rule_conditions: Json
          rule_max: number | null
          rule_min: number | null
          rule_question_key: string | null
          sort_order: number
          template_tier_id: string | null
        }
        Insert: {
          created_at?: string
          frequency?: string
          id?: string
          includes?: string[]
          name: string
          package_id: string
          price: number
          price_kind?: string | null
          price_max?: number | null
          rule_conditions?: Json
          rule_max?: number | null
          rule_min?: number | null
          rule_question_key?: string | null
          sort_order?: number
          template_tier_id?: string | null
        }
        Update: {
          created_at?: string
          frequency?: string
          id?: string
          includes?: string[]
          name?: string
          package_id?: string
          price?: number
          price_kind?: string | null
          price_max?: number | null
          rule_conditions?: Json
          rule_max?: number | null
          rule_min?: number | null
          rule_question_key?: string | null
          sort_order?: number
          template_tier_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "package_tiers_package_id_fkey"
            columns: ["package_id"]
            isOneToOne: false
            referencedRelation: "vendor_packages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "package_tiers_template_tier_id_fkey"
            columns: ["template_tier_id"]
            isOneToOne: false
            referencedRelation: "pricing_template_tiers"
            referencedColumns: ["id"]
          },
        ]
      }
      pricing_template_addons: {
        Row: {
          addon_key: string
          created_at: string
          default_price: number
          description: string | null
          id: string
          label: string
          price_max: number
          price_min: number
          sort_order: number
          template_id: string
        }
        Insert: {
          addon_key: string
          created_at?: string
          default_price?: number
          description?: string | null
          id?: string
          label: string
          price_max?: number
          price_min?: number
          sort_order?: number
          template_id: string
        }
        Update: {
          addon_key?: string
          created_at?: string
          default_price?: number
          description?: string | null
          id?: string
          label?: string
          price_max?: number
          price_min?: number
          sort_order?: number
          template_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pricing_template_addons_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "pricing_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      pricing_template_questions: {
        Row: {
          created_at: string
          id: string
          input_type: string
          max_value: number | null
          min_value: number | null
          options: Json | null
          question_key: string
          question_label: string
          required: boolean
          sort_order: number
          template_id: string
          unit: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          input_type: string
          max_value?: number | null
          min_value?: number | null
          options?: Json | null
          question_key: string
          question_label: string
          required?: boolean
          sort_order?: number
          template_id: string
          unit?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          input_type?: string
          max_value?: number | null
          min_value?: number | null
          options?: Json | null
          question_key?: string
          question_label?: string
          required?: boolean
          sort_order?: number
          template_id?: string
          unit?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pricing_template_questions_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "pricing_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      pricing_template_tiers: {
        Row: {
          created_at: string
          description: string | null
          id: string
          includes: string[]
          max_price: number
          min_price: number
          name: string
          rule_json: Json
          sort_order: number
          suggested_price: number | null
          template_id: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          includes?: string[]
          max_price?: number
          min_price?: number
          name: string
          rule_json?: Json
          sort_order?: number
          suggested_price?: number | null
          template_id: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          includes?: string[]
          max_price?: number
          min_price?: number
          name?: string
          rule_json?: Json
          sort_order?: number
          suggested_price?: number | null
          template_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pricing_template_tiers_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "pricing_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      pricing_templates: {
        Row: {
          created_at: string
          description: string | null
          guardrail_json: Json
          id: string
          is_active: boolean
          name: string
          service_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          guardrail_json?: Json
          id?: string
          is_active?: boolean
          name: string
          service_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          guardrail_json?: Json
          id?: string
          is_active?: boolean
          name?: string
          service_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pricing_templates_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services_catalog"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          address: string | null
          avatar_url: string | null
          city: string | null
          created_at: string
          full_name: string
          id: string
          phone: string | null
          referral_code: string | null
          state: string | null
          stripe_customer_id: string | null
          updated_at: string
          user_id: string
          zip_code: string | null
        }
        Insert: {
          address?: string | null
          avatar_url?: string | null
          city?: string | null
          created_at?: string
          full_name?: string
          id?: string
          phone?: string | null
          referral_code?: string | null
          state?: string | null
          stripe_customer_id?: string | null
          updated_at?: string
          user_id: string
          zip_code?: string | null
        }
        Update: {
          address?: string | null
          avatar_url?: string | null
          city?: string | null
          created_at?: string
          full_name?: string
          id?: string
          phone?: string | null
          referral_code?: string | null
          state?: string | null
          stripe_customer_id?: string | null
          updated_at?: string
          user_id?: string
          zip_code?: string | null
        }
        Relationships: []
      }
      quality_feedback: {
        Row: {
          communication: number
          contractor_id: string
          created_at: string
          customer_id: string
          id: string
          internal_notes: string | null
          punctuality: number
          service_request_id: string
          workmanship: number
          would_recommend: boolean
        }
        Insert: {
          communication: number
          contractor_id: string
          created_at?: string
          customer_id: string
          id?: string
          internal_notes?: string | null
          punctuality: number
          service_request_id: string
          workmanship: number
          would_recommend?: boolean
        }
        Update: {
          communication?: number
          contractor_id?: string
          created_at?: string
          customer_id?: string
          id?: string
          internal_notes?: string | null
          punctuality?: number
          service_request_id?: string
          workmanship?: number
          would_recommend?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "quality_feedback_contractor_id_fkey"
            columns: ["contractor_id"]
            isOneToOne: false
            referencedRelation: "contractors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quality_feedback_service_request_id_fkey"
            columns: ["service_request_id"]
            isOneToOne: true
            referencedRelation: "service_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      recurring_plan_stop_requests: {
        Row: {
          closed_at: string | null
          closed_by: string | null
          created_at: string
          homeowner_id: string
          id: string
          lifecycle_seq: number | null
          plan_state: string
          reason: string
          request_key: string
          resolution: string | null
          seq: number
          series_id: string
        }
        Insert: {
          closed_at?: string | null
          closed_by?: string | null
          created_at?: string
          homeowner_id: string
          id?: string
          lifecycle_seq?: number | null
          plan_state: string
          reason: string
          request_key: string
          resolution?: string | null
          seq?: never
          series_id: string
        }
        Update: {
          closed_at?: string | null
          closed_by?: string | null
          created_at?: string
          homeowner_id?: string
          id?: string
          lifecycle_seq?: number | null
          plan_state?: string
          reason?: string
          request_key?: string
          resolution?: string | null
          seq?: never
          series_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "recurring_plan_stop_requests_series_id_fkey"
            columns: ["series_id"]
            isOneToOne: false
            referencedRelation: "service_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      referrals: {
        Row: {
          created_at: string
          first_service_at: string | null
          id: string
          referral_code: string
          referred_email: string | null
          referred_user_id: string | null
          referrer_user_id: string
          service_points_awarded: boolean
          signed_up_at: string | null
          signup_points_awarded: boolean
        }
        Insert: {
          created_at?: string
          first_service_at?: string | null
          id?: string
          referral_code: string
          referred_email?: string | null
          referred_user_id?: string | null
          referrer_user_id: string
          service_points_awarded?: boolean
          signed_up_at?: string | null
          signup_points_awarded?: boolean
        }
        Update: {
          created_at?: string
          first_service_at?: string | null
          id?: string
          referral_code?: string
          referred_email?: string | null
          referred_user_id?: string | null
          referrer_user_id?: string
          service_points_awarded?: boolean
          signed_up_at?: string | null
          signup_points_awarded?: boolean
        }
        Relationships: []
      }
      request_quote_exceptions: {
        Row: {
          closed_at: string | null
          closed_by: string | null
          id: string
          kind: string
          opened_at: string
          opened_by: string
          reason: string
          request_id: string
          resolution: string | null
          subject: string
        }
        Insert: {
          closed_at?: string | null
          closed_by?: string | null
          id?: string
          kind: string
          opened_at?: string
          opened_by: string
          reason: string
          request_id: string
          resolution?: string | null
          subject: string
        }
        Update: {
          closed_at?: string | null
          closed_by?: string | null
          id?: string
          kind?: string
          opened_at?: string
          opened_by?: string
          reason?: string
          request_id?: string
          resolution?: string | null
          subject?: string
        }
        Relationships: [
          {
            foreignKeyName: "request_quote_exceptions_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "service_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      request_quote_proposals: {
        Row: {
          based_on_revision: number
          context: Json
          contractor_id: string
          corrected: boolean | null
          created_at: string
          decided_at: string | null
          decided_by: string | null
          decision_reason: string | null
          id: string
          items: Json
          proposer_id: string
          quote_id: string | null
          request_id: string
          scope: string
          status: string
          subtotal_cents: number
        }
        Insert: {
          based_on_revision: number
          context: Json
          contractor_id: string
          corrected?: boolean | null
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          decision_reason?: string | null
          id?: string
          items: Json
          proposer_id: string
          quote_id?: string | null
          request_id: string
          scope: string
          status?: string
          subtotal_cents: number
        }
        Update: {
          based_on_revision?: number
          context?: Json
          contractor_id?: string
          corrected?: boolean | null
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          decision_reason?: string | null
          id?: string
          items?: Json
          proposer_id?: string
          quote_id?: string | null
          request_id?: string
          scope?: string
          status?: string
          subtotal_cents?: number
        }
        Relationships: [
          {
            foreignKeyName: "request_quote_proposals_contractor_id_fkey"
            columns: ["contractor_id"]
            isOneToOne: false
            referencedRelation: "contractors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "request_quote_proposals_quote_id_fkey"
            columns: ["quote_id"]
            isOneToOne: false
            referencedRelation: "request_quotes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "request_quote_proposals_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "service_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      request_quote_terms: {
        Row: {
          addons_cents: number
          created_at: string
          deposit_cents: number
          discount_cents: number
          items: Json
          payment_terms: string
          policy_version: string
          proposal_id: string | null
          quote_id: string
          request_id: string
          scope: string
          service_cents: number
          subtotal_cents: number
          tax_basis: string | null
          tax_cents: number | null
          tax_status: string
          total_cents: number | null
        }
        Insert: {
          addons_cents: number
          created_at?: string
          deposit_cents?: number
          discount_cents: number
          items: Json
          payment_terms: string
          policy_version: string
          proposal_id?: string | null
          quote_id: string
          request_id: string
          scope: string
          service_cents: number
          subtotal_cents: number
          tax_basis?: string | null
          tax_cents?: number | null
          tax_status: string
          total_cents?: number | null
        }
        Update: {
          addons_cents?: number
          created_at?: string
          deposit_cents?: number
          discount_cents?: number
          items?: Json
          payment_terms?: string
          policy_version?: string
          proposal_id?: string | null
          quote_id?: string
          request_id?: string
          scope?: string
          service_cents?: number
          subtotal_cents?: number
          tax_basis?: string | null
          tax_cents?: number | null
          tax_status?: string
          total_cents?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "request_quote_terms_proposal_id_fkey"
            columns: ["proposal_id"]
            isOneToOne: false
            referencedRelation: "request_quote_proposals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "request_quote_terms_quote_id_fkey"
            columns: ["quote_id"]
            isOneToOne: true
            referencedRelation: "request_quotes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "request_quote_terms_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "service_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      request_quotes: {
        Row: {
          amount: number
          decided_at: string | null
          decision_actor: string | null
          expires_at: string
          id: string
          policy_version: string
          reason: string
          request_id: string
          revision: number
          sender_id: string
          sent_at: string
          status: string
          supersedes_id: string | null
        }
        Insert: {
          amount: number
          decided_at?: string | null
          decision_actor?: string | null
          expires_at?: string
          id?: string
          policy_version?: string
          reason: string
          request_id: string
          revision: number
          sender_id: string
          sent_at?: string
          status?: string
          supersedes_id?: string | null
        }
        Update: {
          amount?: number
          decided_at?: string | null
          decision_actor?: string | null
          expires_at?: string
          id?: string
          policy_version?: string
          reason?: string
          request_id?: string
          revision?: number
          sender_id?: string
          sent_at?: string
          status?: string
          supersedes_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "request_quotes_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "service_requests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "request_quotes_supersedes_id_fkey"
            columns: ["supersedes_id"]
            isOneToOne: false
            referencedRelation: "request_quotes"
            referencedColumns: ["id"]
          },
        ]
      }
      review_history: {
        Row: {
          action: string
          actor_id: string
          before_value: Json
          created_at: string
          criterion: string | null
          from_state: string | null
          id: string
          moderation_version: number | null
          reason: string
          review_id: string
          revision: number | null
          seq: number
          ticket_id: string | null
          to_state: string | null
        }
        Insert: {
          action: string
          actor_id: string
          before_value: Json
          created_at?: string
          criterion?: string | null
          from_state?: string | null
          id?: string
          moderation_version?: number | null
          reason: string
          review_id: string
          revision?: number | null
          seq?: never
          ticket_id?: string | null
          to_state?: string | null
        }
        Update: {
          action?: string
          actor_id?: string
          before_value?: Json
          created_at?: string
          criterion?: string | null
          from_state?: string | null
          id?: string
          moderation_version?: number | null
          reason?: string
          review_id?: string
          revision?: number | null
          seq?: never
          ticket_id?: string | null
          to_state?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "review_history_review_id_fkey"
            columns: ["review_id"]
            isOneToOne: false
            referencedRelation: "reviews"
            referencedColumns: ["id"]
          },
        ]
      }
      reviews: {
        Row: {
          comment: string | null
          contractor_id: string
          created_at: string
          customer_id: string
          edited_at: string | null
          google_prompt_clicked: boolean
          google_prompt_shown: boolean
          id: string
          moderated_at: string | null
          moderation_criterion: string | null
          moderation_state: string
          moderation_version: number
          rating: number
          revision: number
          service_request_id: string
          vendor_acknowledged_at: string | null
          visibility: Database["public"]["Enums"]["review_visibility"]
        }
        Insert: {
          comment?: string | null
          contractor_id: string
          created_at?: string
          customer_id: string
          edited_at?: string | null
          google_prompt_clicked?: boolean
          google_prompt_shown?: boolean
          id?: string
          moderated_at?: string | null
          moderation_criterion?: string | null
          moderation_state?: string
          moderation_version?: number
          rating: number
          revision?: number
          service_request_id: string
          vendor_acknowledged_at?: string | null
          visibility?: Database["public"]["Enums"]["review_visibility"]
        }
        Update: {
          comment?: string | null
          contractor_id?: string
          created_at?: string
          customer_id?: string
          edited_at?: string | null
          google_prompt_clicked?: boolean
          google_prompt_shown?: boolean
          id?: string
          moderated_at?: string | null
          moderation_criterion?: string | null
          moderation_state?: string
          moderation_version?: number
          rating?: number
          revision?: number
          service_request_id?: string
          vendor_acknowledged_at?: string | null
          visibility?: Database["public"]["Enums"]["review_visibility"]
        }
        Relationships: [
          {
            foreignKeyName: "reviews_contractor_id_fkey"
            columns: ["contractor_id"]
            isOneToOne: false
            referencedRelation: "contractors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reviews_service_request_id_fkey"
            columns: ["service_request_id"]
            isOneToOne: true
            referencedRelation: "service_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      service_categories: {
        Row: {
          created_at: string
          description: string
          icon: string
          id: string
          is_active: boolean
          name: string
          sort_order: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          description?: string
          icon?: string
          id: string
          is_active?: boolean
          name: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string
          icon?: string
          id?: string
          is_active?: boolean
          name?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      service_request_submission_items: {
        Row: {
          selection_index: number
          service_request_id: string
          submission_id: string
        }
        Insert: {
          selection_index: number
          service_request_id: string
          submission_id: string
        }
        Update: {
          selection_index?: number
          service_request_id?: string
          submission_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "service_request_submission_items_service_request_id_fkey"
            columns: ["service_request_id"]
            isOneToOne: true
            referencedRelation: "service_requests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_request_submission_items_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "service_request_submissions"
            referencedColumns: ["id"]
          },
        ]
      }
      service_request_submissions: {
        Row: {
          created_at: string
          customer_id: string
          id: string
          payload_hash: string
          result: Json
          submission_key: string
        }
        Insert: {
          created_at?: string
          customer_id: string
          id?: string
          payload_hash: string
          result: Json
          submission_key: string
        }
        Update: {
          created_at?: string
          customer_id?: string
          id?: string
          payload_hash?: string
          result?: Json
          submission_key?: string
        }
        Relationships: []
      }
      service_requests: {
        Row: {
          address: string
          assigned_at: string | null
          base_amount: number | null
          city: string
          confirmation_deadline_at: string | null
          confirmation_due_at: string | null
          confirmation_sent_at: string | null
          contractor_id: string | null
          created_at: string
          current_quote_id: string | null
          customer_id: string
          declined_contractor_ids: string[]
          description: string | null
          dispute_reason: string | null
          dispute_resolution: string | null
          dispute_resolved_at: string | null
          disputed: boolean
          disputed_at: string | null
          frequency: string
          homeowner_confirmed_at: string | null
          id: string
          last_match_expired_at: string | null
          match_attempt_count: number
          match_expires_at: string | null
          matching_status: string
          needs_admin_review: boolean
          notes: string | null
          occurrence_key: string | null
          package_answers: Json | null
          package_id: string | null
          package_question_answers: Json
          package_tier_id: string | null
          payment_captured_at: string | null
          payment_status: Database["public"]["Enums"]["job_payment_status"]
          photo_proof_urls: string[]
          platform_fee: number | null
          preferred_contractor_id: string | null
          preferred_date: string | null
          preferred_time: string | null
          pricing_inputs: Json | null
          pricing_mode: string
          promotion_id: string | null
          quote_amount: number | null
          quote_approved_at: string | null
          quote_declined_at: string | null
          quote_expires_at: string | null
          quote_only: boolean
          quote_revision: number
          quote_status: string | null
          recurrence_parent_id: string | null
          resolved_price: number | null
          review_request_due_at: string | null
          review_requested_at: string | null
          scheduled_start_at: string | null
          service_catalog_id: string | null
          service_type: string
          state: string
          status: Database["public"]["Enums"]["request_status"]
          stripe_subscription_id: string | null
          stripe_subscription_status: string | null
          timezone: string
          total_amount: number | null
          updated_at: string
          vendor_completed_at: string | null
          vendor_reminder_sent_at: string | null
          zip_code: string | null
        }
        Insert: {
          address: string
          assigned_at?: string | null
          base_amount?: number | null
          city?: string
          confirmation_deadline_at?: string | null
          confirmation_due_at?: string | null
          confirmation_sent_at?: string | null
          contractor_id?: string | null
          created_at?: string
          current_quote_id?: string | null
          customer_id: string
          declined_contractor_ids?: string[]
          description?: string | null
          dispute_reason?: string | null
          dispute_resolution?: string | null
          dispute_resolved_at?: string | null
          disputed?: boolean
          disputed_at?: string | null
          frequency?: string
          homeowner_confirmed_at?: string | null
          id?: string
          last_match_expired_at?: string | null
          match_attempt_count?: number
          match_expires_at?: string | null
          matching_status?: string
          needs_admin_review?: boolean
          notes?: string | null
          occurrence_key?: string | null
          package_answers?: Json | null
          package_id?: string | null
          package_question_answers?: Json
          package_tier_id?: string | null
          payment_captured_at?: string | null
          payment_status?: Database["public"]["Enums"]["job_payment_status"]
          photo_proof_urls?: string[]
          platform_fee?: number | null
          preferred_contractor_id?: string | null
          preferred_date?: string | null
          preferred_time?: string | null
          pricing_inputs?: Json | null
          pricing_mode?: string
          promotion_id?: string | null
          quote_amount?: number | null
          quote_approved_at?: string | null
          quote_declined_at?: string | null
          quote_expires_at?: string | null
          quote_only?: boolean
          quote_revision?: number
          quote_status?: string | null
          recurrence_parent_id?: string | null
          resolved_price?: number | null
          review_request_due_at?: string | null
          review_requested_at?: string | null
          scheduled_start_at?: string | null
          service_catalog_id?: string | null
          service_type: string
          state?: string
          status?: Database["public"]["Enums"]["request_status"]
          stripe_subscription_id?: string | null
          stripe_subscription_status?: string | null
          timezone?: string
          total_amount?: number | null
          updated_at?: string
          vendor_completed_at?: string | null
          vendor_reminder_sent_at?: string | null
          zip_code?: string | null
        }
        Update: {
          address?: string
          assigned_at?: string | null
          base_amount?: number | null
          city?: string
          confirmation_deadline_at?: string | null
          confirmation_due_at?: string | null
          confirmation_sent_at?: string | null
          contractor_id?: string | null
          created_at?: string
          current_quote_id?: string | null
          customer_id?: string
          declined_contractor_ids?: string[]
          description?: string | null
          dispute_reason?: string | null
          dispute_resolution?: string | null
          dispute_resolved_at?: string | null
          disputed?: boolean
          disputed_at?: string | null
          frequency?: string
          homeowner_confirmed_at?: string | null
          id?: string
          last_match_expired_at?: string | null
          match_attempt_count?: number
          match_expires_at?: string | null
          matching_status?: string
          needs_admin_review?: boolean
          notes?: string | null
          occurrence_key?: string | null
          package_answers?: Json | null
          package_id?: string | null
          package_question_answers?: Json
          package_tier_id?: string | null
          payment_captured_at?: string | null
          payment_status?: Database["public"]["Enums"]["job_payment_status"]
          photo_proof_urls?: string[]
          platform_fee?: number | null
          preferred_contractor_id?: string | null
          preferred_date?: string | null
          preferred_time?: string | null
          pricing_inputs?: Json | null
          pricing_mode?: string
          promotion_id?: string | null
          quote_amount?: number | null
          quote_approved_at?: string | null
          quote_declined_at?: string | null
          quote_expires_at?: string | null
          quote_only?: boolean
          quote_revision?: number
          quote_status?: string | null
          recurrence_parent_id?: string | null
          resolved_price?: number | null
          review_request_due_at?: string | null
          review_requested_at?: string | null
          scheduled_start_at?: string | null
          service_catalog_id?: string | null
          service_type?: string
          state?: string
          status?: Database["public"]["Enums"]["request_status"]
          stripe_subscription_id?: string | null
          stripe_subscription_status?: string | null
          timezone?: string
          total_amount?: number | null
          updated_at?: string
          vendor_completed_at?: string | null
          vendor_reminder_sent_at?: string | null
          zip_code?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "service_requests_contractor_id_fkey"
            columns: ["contractor_id"]
            isOneToOne: false
            referencedRelation: "contractors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_requests_current_quote_id_fkey"
            columns: ["current_quote_id"]
            isOneToOne: false
            referencedRelation: "request_quotes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_requests_package_id_fkey"
            columns: ["package_id"]
            isOneToOne: false
            referencedRelation: "vendor_packages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_requests_package_tier_id_fkey"
            columns: ["package_tier_id"]
            isOneToOne: false
            referencedRelation: "package_tiers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_requests_preferred_contractor_id_fkey"
            columns: ["preferred_contractor_id"]
            isOneToOne: false
            referencedRelation: "contractors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_requests_promotion_id_fkey"
            columns: ["promotion_id"]
            isOneToOne: false
            referencedRelation: "package_promotions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_requests_recurrence_parent_id_fkey"
            columns: ["recurrence_parent_id"]
            isOneToOne: false
            referencedRelation: "service_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      services_catalog: {
        Row: {
          available_frequencies: string[]
          category_id: string
          created_at: string
          default_deposit_amount: number | null
          default_frequency: string
          descriptor: string
          icon: string
          id: string
          is_active: boolean
          is_popular: boolean
          monthly_price: number
          name: string
          one_time_price: number
          pricing_mode: string
          sort_order: number
          tags: string[]
          updated_at: string
          weekly_price: number | null
        }
        Insert: {
          available_frequencies?: string[]
          category_id: string
          created_at?: string
          default_deposit_amount?: number | null
          default_frequency?: string
          descriptor?: string
          icon?: string
          id: string
          is_active?: boolean
          is_popular?: boolean
          monthly_price?: number
          name: string
          one_time_price?: number
          pricing_mode?: string
          sort_order?: number
          tags?: string[]
          updated_at?: string
          weekly_price?: number | null
        }
        Update: {
          available_frequencies?: string[]
          category_id?: string
          created_at?: string
          default_deposit_amount?: number | null
          default_frequency?: string
          descriptor?: string
          icon?: string
          id?: string
          is_active?: boolean
          is_popular?: boolean
          monthly_price?: number
          name?: string
          one_time_price?: number
          pricing_mode?: string
          sort_order?: number
          tags?: string[]
          updated_at?: string
          weekly_price?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "services_catalog_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "service_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      smart_picks: {
        Row: {
          bonus_description: string | null
          contractor_id: string
          created_at: string
          custom_highlight: string | null
          id: string
          is_active: boolean
          pick_type: string
          service_id: string
          updated_at: string
        }
        Insert: {
          bonus_description?: string | null
          contractor_id: string
          created_at?: string
          custom_highlight?: string | null
          id?: string
          is_active?: boolean
          pick_type: string
          service_id: string
          updated_at?: string
        }
        Update: {
          bonus_description?: string | null
          contractor_id?: string
          created_at?: string
          custom_highlight?: string | null
          id?: string
          is_active?: boolean
          pick_type?: string
          service_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "smart_picks_contractor_id_fkey"
            columns: ["contractor_id"]
            isOneToOne: false
            referencedRelation: "contractors"
            referencedColumns: ["id"]
          },
        ]
      }
      stripe_webhook_events: {
        Row: {
          event_id: string
          event_type: string
          processed_at: string
        }
        Insert: {
          event_id: string
          event_type: string
          processed_at?: string
        }
        Update: {
          event_id?: string
          event_type?: string
          processed_at?: string
        }
        Relationships: []
      }
      support_ticket_events: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          from_value: string | null
          id: string
          payload: Json | null
          reason: string | null
          request_key: string | null
          seq: number
          ticket_id: string
          to_value: string | null
          version: number
        }
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          from_value?: string | null
          id?: string
          payload?: Json | null
          reason?: string | null
          request_key?: string | null
          seq?: never
          ticket_id: string
          to_value?: string | null
          version: number
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          from_value?: string | null
          id?: string
          payload?: Json | null
          reason?: string | null
          request_key?: string | null
          seq?: never
          ticket_id?: string
          to_value?: string | null
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "support_ticket_events_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "support_tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      support_ticket_messages: {
        Row: {
          author_id: string
          author_role: string
          body: string
          created_at: string
          id: string
          request_key: string
          ticket_id: string
          visibility: string
        }
        Insert: {
          author_id: string
          author_role: string
          body: string
          created_at?: string
          id?: string
          request_key: string
          ticket_id: string
          visibility: string
        }
        Update: {
          author_id?: string
          author_role?: string
          body?: string
          created_at?: string
          id?: string
          request_key?: string
          ticket_id?: string
          visibility?: string
        }
        Relationships: [
          {
            foreignKeyName: "support_ticket_messages_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "support_tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      support_tickets: {
        Row: {
          assigned_to: string | null
          closed_at: string | null
          created_at: string
          description: string
          id: string
          issue_type: string
          job_id: string | null
          next_action: string
          opened_by: string | null
          priority: string
          queue_owner: string
          request_key: string | null
          response_due_at: string | null
          status: string
          subject: string
          ticket_number: string
          updated_at: string
          user_id: string
          version: number
        }
        Insert: {
          assigned_to?: string | null
          closed_at?: string | null
          created_at?: string
          description: string
          id?: string
          issue_type: string
          job_id?: string | null
          next_action?: string
          opened_by?: string | null
          priority?: string
          queue_owner?: string
          request_key?: string | null
          response_due_at?: string | null
          status?: string
          subject: string
          ticket_number: string
          updated_at?: string
          user_id: string
          version?: number
        }
        Update: {
          assigned_to?: string | null
          closed_at?: string | null
          created_at?: string
          description?: string
          id?: string
          issue_type?: string
          job_id?: string | null
          next_action?: string
          opened_by?: string | null
          priority?: string
          queue_owner?: string
          request_key?: string | null
          response_due_at?: string | null
          status?: string
          subject?: string
          ticket_number?: string
          updated_at?: string
          user_id?: string
          version?: number
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      vendor_account_link_decisions: {
        Row: {
          action: string
          actor: string
          application_version_id: string
          auth_user_id: string
          business_key: string
          contractor_id: string
          created_at: string
          invitation_attempt_id: string | null
          onboarding_revision: number
          reason: string
          recipient_email: string
          sequence: number
        }
        Insert: {
          action: string
          actor: string
          application_version_id: string
          auth_user_id: string
          business_key: string
          contractor_id: string
          created_at?: string
          invitation_attempt_id?: string | null
          onboarding_revision: number
          reason: string
          recipient_email: string
          sequence?: never
        }
        Update: {
          action?: string
          actor?: string
          application_version_id?: string
          auth_user_id?: string
          business_key?: string
          contractor_id?: string
          created_at?: string
          invitation_attempt_id?: string | null
          onboarding_revision?: number
          reason?: string
          recipient_email?: string
          sequence?: never
        }
        Relationships: [
          {
            foreignKeyName: "vendor_account_link_decisions_application_version_id_fkey"
            columns: ["application_version_id"]
            isOneToOne: false
            referencedRelation: "vendor_application_versions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vendor_account_link_decisions_contractor_id_fkey"
            columns: ["contractor_id"]
            isOneToOne: false
            referencedRelation: "vendor_onboarding"
            referencedColumns: ["contractor_id"]
          },
          {
            foreignKeyName: "vendor_account_link_decisions_invitation_attempt_id_fkey"
            columns: ["invitation_attempt_id"]
            isOneToOne: false
            referencedRelation: "vendor_invitation_acceptances"
            referencedColumns: ["attempt_id"]
          },
        ]
      }
      vendor_application_closures: {
        Row: {
          actor: string
          application_id: string
          before_status: string
          business_key: string
          created_at: string
          id: string
          outcome: string
          reason: string
          sequence: number
        }
        Insert: {
          actor: string
          application_id: string
          before_status: string
          business_key: string
          created_at?: string
          id?: string
          outcome: string
          reason: string
          sequence?: never
        }
        Update: {
          actor?: string
          application_id?: string
          before_status?: string
          business_key?: string
          created_at?: string
          id?: string
          outcome?: string
          reason?: string
          sequence?: never
        }
        Relationships: [
          {
            foreignKeyName: "vendor_application_closures_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "vendor_applications"
            referencedColumns: ["id"]
          },
        ]
      }
      vendor_application_retention_actions: {
        Row: {
          action: string
          actor: string
          application_id: string
          business_key: string
          created_at: string
          id: string
          reason: string
          sequence: number
          size_bytes: number | null
          storage_path: string
          under_hold: boolean
        }
        Insert: {
          action: string
          actor: string
          application_id: string
          business_key: string
          created_at?: string
          id?: string
          reason: string
          sequence?: never
          size_bytes?: number | null
          storage_path: string
          under_hold: boolean
        }
        Update: {
          action?: string
          actor?: string
          application_id?: string
          business_key?: string
          created_at?: string
          id?: string
          reason?: string
          sequence?: never
          size_bytes?: number | null
          storage_path?: string
          under_hold?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "vendor_application_retention_actions_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "vendor_applications"
            referencedColumns: ["id"]
          },
        ]
      }
      vendor_application_retention_hold_events: {
        Row: {
          action: string
          actor: string
          application_id: string
          business_key: string
          created_at: string
          id: string
          reason: string
          sequence: number
        }
        Insert: {
          action: string
          actor: string
          application_id: string
          business_key: string
          created_at?: string
          id?: string
          reason: string
          sequence?: never
        }
        Update: {
          action?: string
          actor?: string
          application_id?: string
          business_key?: string
          created_at?: string
          id?: string
          reason?: string
          sequence?: never
        }
        Relationships: [
          {
            foreignKeyName: "vendor_application_retention_hold_events_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "vendor_applications"
            referencedColumns: ["id"]
          },
        ]
      }
      vendor_application_versions: {
        Row: {
          application: Json
          application_id: string
          created_at: string
          id: string
          revision: number
        }
        Insert: {
          application: Json
          application_id: string
          created_at?: string
          id?: string
          revision: number
        }
        Update: {
          application?: Json
          application_id?: string
          created_at?: string
          id?: string
          revision?: number
        }
        Relationships: [
          {
            foreignKeyName: "vendor_application_versions_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "vendor_applications"
            referencedColumns: ["id"]
          },
        ]
      }
      vendor_applications: {
        Row: {
          activated_at: string | null
          additional_notes: string | null
          address: string | null
          availability: string | null
          business_description: string | null
          business_name: string
          contractor_id: string | null
          created_at: string
          credentials: string[]
          document_urls: string[]
          email: string
          first_name: string
          id: string
          insurance_policy_number: string | null
          invite_error: string | null
          invite_expires_at: string | null
          invite_status: string
          invited_at: string | null
          invited_user_id: string | null
          last_name: string
          license_number: string | null
          other_certification: string | null
          phone: string
          preferred_contact: string | null
          primary_category: string | null
          service_areas: string | null
          services: string[]
          status: string
          team_size: string | null
          updated_at: string
          website: string | null
          years_experience: number
        }
        Insert: {
          activated_at?: string | null
          additional_notes?: string | null
          address?: string | null
          availability?: string | null
          business_description?: string | null
          business_name: string
          contractor_id?: string | null
          created_at?: string
          credentials?: string[]
          document_urls?: string[]
          email: string
          first_name: string
          id?: string
          insurance_policy_number?: string | null
          invite_error?: string | null
          invite_expires_at?: string | null
          invite_status?: string
          invited_at?: string | null
          invited_user_id?: string | null
          last_name: string
          license_number?: string | null
          other_certification?: string | null
          phone: string
          preferred_contact?: string | null
          primary_category?: string | null
          service_areas?: string | null
          services?: string[]
          status?: string
          team_size?: string | null
          updated_at?: string
          website?: string | null
          years_experience?: number
        }
        Update: {
          activated_at?: string | null
          additional_notes?: string | null
          address?: string | null
          availability?: string | null
          business_description?: string | null
          business_name?: string
          contractor_id?: string | null
          created_at?: string
          credentials?: string[]
          document_urls?: string[]
          email?: string
          first_name?: string
          id?: string
          insurance_policy_number?: string | null
          invite_error?: string | null
          invite_expires_at?: string | null
          invite_status?: string
          invited_at?: string | null
          invited_user_id?: string | null
          last_name?: string
          license_number?: string | null
          other_certification?: string | null
          phone?: string
          preferred_contact?: string | null
          primary_category?: string | null
          service_areas?: string | null
          services?: string[]
          status?: string
          team_size?: string | null
          updated_at?: string
          website?: string | null
          years_experience?: number
        }
        Relationships: [
          {
            foreignKeyName: "vendor_applications_contractor_id_fkey"
            columns: ["contractor_id"]
            isOneToOne: false
            referencedRelation: "contractors"
            referencedColumns: ["id"]
          },
        ]
      }
      vendor_checklist_evidence_requests: {
        Row: {
          accepted_at: string
          actor: string
          business_key: string
          contractor_id: string
          created_at: string
          evidence_id: string
          evidence_ref: string
          expires_at: string | null
          kind: string
          requirement_version: string
          supersedes: string | null
        }
        Insert: {
          accepted_at: string
          actor: string
          business_key: string
          contractor_id: string
          created_at?: string
          evidence_id: string
          evidence_ref: string
          expires_at?: string | null
          kind: string
          requirement_version: string
          supersedes?: string | null
        }
        Update: {
          accepted_at?: string
          actor?: string
          business_key?: string
          contractor_id?: string
          created_at?: string
          evidence_id?: string
          evidence_ref?: string
          expires_at?: string | null
          kind?: string
          requirement_version?: string
          supersedes?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "vendor_checklist_evidence_requests_contractor_id_fkey"
            columns: ["contractor_id"]
            isOneToOne: false
            referencedRelation: "vendor_onboarding"
            referencedColumns: ["contractor_id"]
          },
          {
            foreignKeyName: "vendor_checklist_evidence_requests_evidence_id_fkey"
            columns: ["evidence_id"]
            isOneToOne: true
            referencedRelation: "vendor_compliance_evidence"
            referencedColumns: ["id"]
          },
        ]
      }
      vendor_compliance_evidence: {
        Row: {
          accepted_at: string
          application_version_id: string
          contractor_id: string
          created_at: string
          evidence_ref: string
          expires_at: string | null
          id: string
          kind: string
          requirement_version: string
          reviewed_by: string
          supersedes: string | null
        }
        Insert: {
          accepted_at: string
          application_version_id: string
          contractor_id: string
          created_at?: string
          evidence_ref: string
          expires_at?: string | null
          id?: string
          kind: string
          requirement_version: string
          reviewed_by: string
          supersedes?: string | null
        }
        Update: {
          accepted_at?: string
          application_version_id?: string
          contractor_id?: string
          created_at?: string
          evidence_ref?: string
          expires_at?: string | null
          id?: string
          kind?: string
          requirement_version?: string
          reviewed_by?: string
          supersedes?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "vendor_compliance_evidence_application_version_id_fkey"
            columns: ["application_version_id"]
            isOneToOne: false
            referencedRelation: "vendor_application_versions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vendor_compliance_evidence_contractor_id_fkey"
            columns: ["contractor_id"]
            isOneToOne: false
            referencedRelation: "vendor_onboarding"
            referencedColumns: ["contractor_id"]
          },
          {
            foreignKeyName: "vendor_compliance_evidence_supersedes_fkey"
            columns: ["supersedes"]
            isOneToOne: true
            referencedRelation: "vendor_compliance_evidence"
            referencedColumns: ["id"]
          },
        ]
      }
      vendor_compliance_requirements: {
        Row: {
          created_at: string
          created_by: string
          description: string
          effective_at: string
          expires_at: string | null
          id: string
          kind: string
          requirement_version: string
          service_id: string
          zip_code: string
        }
        Insert: {
          created_at?: string
          created_by: string
          description: string
          effective_at: string
          expires_at?: string | null
          id?: string
          kind: string
          requirement_version: string
          service_id: string
          zip_code: string
        }
        Update: {
          created_at?: string
          created_by?: string
          description?: string
          effective_at?: string
          expires_at?: string | null
          id?: string
          kind?: string
          requirement_version?: string
          service_id?: string
          zip_code?: string
        }
        Relationships: [
          {
            foreignKeyName: "vendor_compliance_requirements_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services_catalog"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vendor_compliance_requirements_zip_code_fkey"
            columns: ["zip_code"]
            isOneToOne: false
            referencedRelation: "coverage_areas"
            referencedColumns: ["zip_code"]
          },
        ]
      }
      vendor_cutover_control: {
        Row: {
          enforced: boolean
          finalized_at: string | null
          finalized_by: string | null
          reason: string | null
          singleton: boolean
        }
        Insert: {
          enforced?: boolean
          finalized_at?: string | null
          finalized_by?: string | null
          reason?: string | null
          singleton?: boolean
        }
        Update: {
          enforced?: boolean
          finalized_at?: string | null
          finalized_by?: string | null
          reason?: string | null
          singleton?: boolean
        }
        Relationships: []
      }
      vendor_cutover_decisions: {
        Row: {
          contractor_id: string
          disposition: string
          onboarding_revision: number | null
          reason: string
          reviewed_at: string
          reviewed_by: string
        }
        Insert: {
          contractor_id: string
          disposition: string
          onboarding_revision?: number | null
          reason: string
          reviewed_at?: string
          reviewed_by: string
        }
        Update: {
          contractor_id?: string
          disposition?: string
          onboarding_revision?: number | null
          reason?: string
          reviewed_at?: string
          reviewed_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "vendor_cutover_decisions_contractor_id_fkey"
            columns: ["contractor_id"]
            isOneToOne: true
            referencedRelation: "contractors"
            referencedColumns: ["id"]
          },
        ]
      }
      vendor_invitation_acceptances: {
        Row: {
          accepted_at: string
          application_version_id: string
          attempt_id: string
          auth_user_id: string
        }
        Insert: {
          accepted_at?: string
          application_version_id: string
          attempt_id: string
          auth_user_id: string
        }
        Update: {
          accepted_at?: string
          application_version_id?: string
          attempt_id?: string
          auth_user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "vendor_invitation_acceptances_application_version_id_fkey"
            columns: ["application_version_id"]
            isOneToOne: false
            referencedRelation: "vendor_application_versions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vendor_invitation_acceptances_attempt_id_fkey"
            columns: ["attempt_id"]
            isOneToOne: true
            referencedRelation: "vendor_invitation_dispatches"
            referencedColumns: ["attempt_id"]
          },
        ]
      }
      vendor_invitation_attempts: {
        Row: {
          application_version_id: string
          business_key: string
          contractor_id: string
          created_at: string
          created_by: string
          expires_at: string
          id: string
          provider_reference: string | null
          status: string
        }
        Insert: {
          application_version_id: string
          business_key: string
          contractor_id: string
          created_at?: string
          created_by: string
          expires_at: string
          id?: string
          provider_reference?: string | null
          status?: string
        }
        Update: {
          application_version_id?: string
          business_key?: string
          contractor_id?: string
          created_at?: string
          created_by?: string
          expires_at?: string
          id?: string
          provider_reference?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "vendor_invitation_attempts_application_version_id_fkey"
            columns: ["application_version_id"]
            isOneToOne: false
            referencedRelation: "vendor_application_versions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vendor_invitation_attempts_contractor_id_fkey"
            columns: ["contractor_id"]
            isOneToOne: false
            referencedRelation: "vendor_onboarding"
            referencedColumns: ["contractor_id"]
          },
        ]
      }
      vendor_invitation_dispatches: {
        Row: {
          attempt_id: string
          auth_user_id: string | null
          recipient_email: string
          refusal_code: string | null
          refused_account_id: string | null
          resolved_at: string | null
          started_at: string
          started_by: string
          state: string
        }
        Insert: {
          attempt_id: string
          auth_user_id?: string | null
          recipient_email: string
          refusal_code?: string | null
          refused_account_id?: string | null
          resolved_at?: string | null
          started_at?: string
          started_by: string
          state?: string
        }
        Update: {
          attempt_id?: string
          auth_user_id?: string | null
          recipient_email?: string
          refusal_code?: string | null
          refused_account_id?: string | null
          resolved_at?: string | null
          started_at?: string
          started_by?: string
          state?: string
        }
        Relationships: [
          {
            foreignKeyName: "vendor_invitation_dispatches_attempt_id_fkey"
            columns: ["attempt_id"]
            isOneToOne: true
            referencedRelation: "vendor_invitation_attempts"
            referencedColumns: ["id"]
          },
        ]
      }
      vendor_invitation_events: {
        Row: {
          actor: string
          attempt_id: string
          created_at: string
          evidence: string
          id: string
          previous_status: string
          status: string
        }
        Insert: {
          actor: string
          attempt_id: string
          created_at?: string
          evidence: string
          id?: string
          previous_status: string
          status: string
        }
        Update: {
          actor?: string
          attempt_id?: string
          created_at?: string
          evidence?: string
          id?: string
          previous_status?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "vendor_invitation_events_attempt_id_fkey"
            columns: ["attempt_id"]
            isOneToOne: false
            referencedRelation: "vendor_invitation_attempts"
            referencedColumns: ["id"]
          },
        ]
      }
      vendor_onboarding: {
        Row: {
          application_version_id: string
          contractor_id: string
          created_at: string
          revision: number
          status: string
        }
        Insert: {
          application_version_id: string
          contractor_id: string
          created_at?: string
          revision?: number
          status?: string
        }
        Update: {
          application_version_id?: string
          contractor_id?: string
          created_at?: string
          revision?: number
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "vendor_onboarding_application_version_id_fkey"
            columns: ["application_version_id"]
            isOneToOne: false
            referencedRelation: "vendor_application_versions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vendor_onboarding_contractor_id_fkey"
            columns: ["contractor_id"]
            isOneToOne: true
            referencedRelation: "contractors"
            referencedColumns: ["id"]
          },
        ]
      }
      vendor_onboarding_events: {
        Row: {
          action: string
          actor: string
          after_status: string
          before_status: string
          business_key: string
          contractor_id: string
          created_at: string
          evidence_ids: string[]
          id: string
          reason: string
          revision: number
        }
        Insert: {
          action: string
          actor: string
          after_status: string
          before_status: string
          business_key: string
          contractor_id: string
          created_at?: string
          evidence_ids?: string[]
          id?: string
          reason: string
          revision: number
        }
        Update: {
          action?: string
          actor?: string
          after_status?: string
          before_status?: string
          business_key?: string
          contractor_id?: string
          created_at?: string
          evidence_ids?: string[]
          id?: string
          reason?: string
          revision?: number
        }
        Relationships: [
          {
            foreignKeyName: "vendor_onboarding_events_contractor_id_fkey"
            columns: ["contractor_id"]
            isOneToOne: false
            referencedRelation: "vendor_onboarding"
            referencedColumns: ["contractor_id"]
          },
        ]
      }
      vendor_onboarding_review_starts: {
        Row: {
          actor: string
          application_id: string
          business_key: string
          contractor_id: string
          created_at: string
          expected_version_id: string
          reason: string
        }
        Insert: {
          actor: string
          application_id: string
          business_key: string
          contractor_id: string
          created_at?: string
          expected_version_id: string
          reason: string
        }
        Update: {
          actor?: string
          application_id?: string
          business_key?: string
          contractor_id?: string
          created_at?: string
          expected_version_id?: string
          reason?: string
        }
        Relationships: [
          {
            foreignKeyName: "vendor_onboarding_review_starts_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: true
            referencedRelation: "vendor_applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vendor_onboarding_review_starts_contractor_id_fkey"
            columns: ["contractor_id"]
            isOneToOne: true
            referencedRelation: "vendor_onboarding"
            referencedColumns: ["contractor_id"]
          },
          {
            foreignKeyName: "vendor_onboarding_review_starts_expected_version_id_fkey"
            columns: ["expected_version_id"]
            isOneToOne: false
            referencedRelation: "vendor_application_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      vendor_packages: {
        Row: {
          contractor_id: string
          created_at: string
          default_frequency: string
          deposit_amount: number | null
          description: string | null
          first_published_at: string | null
          id: string
          included_scope: string[]
          is_active: boolean
          lineage_id: string | null
          name: string
          needs_review: boolean
          policy_notes: string | null
          pricing_mode: string
          revision_number: number
          service_id: string
          sort_order: number
          template_id: string | null
          updated_at: string
        }
        Insert: {
          contractor_id: string
          created_at?: string
          default_frequency?: string
          deposit_amount?: number | null
          description?: string | null
          first_published_at?: string | null
          id?: string
          included_scope?: string[]
          is_active?: boolean
          lineage_id?: string | null
          name: string
          needs_review?: boolean
          policy_notes?: string | null
          pricing_mode?: string
          revision_number?: number
          service_id: string
          sort_order?: number
          template_id?: string | null
          updated_at?: string
        }
        Update: {
          contractor_id?: string
          created_at?: string
          default_frequency?: string
          deposit_amount?: number | null
          description?: string | null
          first_published_at?: string | null
          id?: string
          included_scope?: string[]
          is_active?: boolean
          lineage_id?: string | null
          name?: string
          needs_review?: boolean
          policy_notes?: string | null
          pricing_mode?: string
          revision_number?: number
          service_id?: string
          sort_order?: number
          template_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "vendor_packages_contractor_id_fkey"
            columns: ["contractor_id"]
            isOneToOne: false
            referencedRelation: "contractors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vendor_packages_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services_catalog"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vendor_packages_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "pricing_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      vendor_renewal_document_decisions: {
        Row: {
          actor: string
          business_key: string
          created_at: string
          document_id: string
          evidence_id: string | null
          note: string | null
          outcome: string
        }
        Insert: {
          actor: string
          business_key: string
          created_at?: string
          document_id: string
          evidence_id?: string | null
          note?: string | null
          outcome: string
        }
        Update: {
          actor?: string
          business_key?: string
          created_at?: string
          document_id?: string
          evidence_id?: string | null
          note?: string | null
          outcome?: string
        }
        Relationships: [
          {
            foreignKeyName: "vendor_renewal_document_decisions_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: true
            referencedRelation: "vendor_renewal_documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vendor_renewal_document_decisions_evidence_id_fkey"
            columns: ["evidence_id"]
            isOneToOne: true
            referencedRelation: "vendor_compliance_evidence"
            referencedColumns: ["id"]
          },
        ]
      }
      vendor_renewal_documents: {
        Row: {
          contractor_id: string
          created_at: string
          file_name: string
          id: string
          kind: string
          mime_type: string
          size_bytes: number
          storage_path: string
          submitted_as: string
          submitted_by: string
        }
        Insert: {
          contractor_id: string
          created_at?: string
          file_name: string
          id?: string
          kind: string
          mime_type: string
          size_bytes: number
          storage_path: string
          submitted_as: string
          submitted_by: string
        }
        Update: {
          contractor_id?: string
          created_at?: string
          file_name?: string
          id?: string
          kind?: string
          mime_type?: string
          size_bytes?: number
          storage_path?: string
          submitted_as?: string
          submitted_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "vendor_renewal_documents_contractor_id_fkey"
            columns: ["contractor_id"]
            isOneToOne: false
            referencedRelation: "vendor_onboarding"
            referencedColumns: ["contractor_id"]
          },
        ]
      }
      vendor_renewal_retention_actions: {
        Row: {
          action: string
          actor: string
          business_key: string
          created_at: string
          document_id: string
          id: string
          reason: string
          sequence: number
          under_hold: boolean
        }
        Insert: {
          action: string
          actor: string
          business_key: string
          created_at?: string
          document_id: string
          id?: string
          reason: string
          sequence?: never
          under_hold: boolean
        }
        Update: {
          action?: string
          actor?: string
          business_key?: string
          created_at?: string
          document_id?: string
          id?: string
          reason?: string
          sequence?: never
          under_hold?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "vendor_renewal_retention_actions_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "vendor_renewal_documents"
            referencedColumns: ["id"]
          },
        ]
      }
      vendor_renewal_upload_retention_actions: {
        Row: {
          action: string
          actor: string
          business_key: string
          contractor_id: string
          created_at: string
          id: string
          reason: string
          sequence: number
          size_bytes: number | null
          storage_path: string
          under_hold: boolean
        }
        Insert: {
          action: string
          actor: string
          business_key: string
          contractor_id: string
          created_at?: string
          id?: string
          reason: string
          sequence?: never
          size_bytes?: number | null
          storage_path: string
          under_hold: boolean
        }
        Update: {
          action?: string
          actor?: string
          business_key?: string
          contractor_id?: string
          created_at?: string
          id?: string
          reason?: string
          sequence?: never
          size_bytes?: number | null
          storage_path?: string
          under_hold?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "vendor_renewal_upload_retention_actions_contractor_id_fkey"
            columns: ["contractor_id"]
            isOneToOne: false
            referencedRelation: "contractors"
            referencedColumns: ["id"]
          },
        ]
      }
      vendor_requirement_evidence: {
        Row: {
          bound_at: string
          bound_by: string
          contractor_id: string
          evidence_id: string
          requirement_id: string
        }
        Insert: {
          bound_at?: string
          bound_by: string
          contractor_id: string
          evidence_id: string
          requirement_id: string
        }
        Update: {
          bound_at?: string
          bound_by?: string
          contractor_id?: string
          evidence_id?: string
          requirement_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "vendor_requirement_evidence_contractor_id_fkey"
            columns: ["contractor_id"]
            isOneToOne: false
            referencedRelation: "vendor_onboarding"
            referencedColumns: ["contractor_id"]
          },
          {
            foreignKeyName: "vendor_requirement_evidence_evidence_id_fkey"
            columns: ["evidence_id"]
            isOneToOne: false
            referencedRelation: "vendor_compliance_evidence"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vendor_requirement_evidence_requirement_id_fkey"
            columns: ["requirement_id"]
            isOneToOne: false
            referencedRelation: "vendor_compliance_requirements"
            referencedColumns: ["id"]
          },
        ]
      }
      vendor_retention_deletion_requests: {
        Row: {
          actor: string
          business_key: string
          created_at: string
          id: string
          reason: string
          scope: string
          sequence: number
          storage_path: string
          subject_id: string
        }
        Insert: {
          actor: string
          business_key: string
          created_at?: string
          id?: string
          reason: string
          scope: string
          sequence?: never
          storage_path: string
          subject_id: string
        }
        Update: {
          actor?: string
          business_key?: string
          created_at?: string
          id?: string
          reason?: string
          scope?: string
          sequence?: never
          storage_path?: string
          subject_id?: string
        }
        Relationships: []
      }
      vendor_retention_hold_events: {
        Row: {
          action: string
          actor: string
          business_key: string
          contractor_id: string
          created_at: string
          id: string
          reason: string
          sequence: number
        }
        Insert: {
          action: string
          actor: string
          business_key: string
          contractor_id: string
          created_at?: string
          id?: string
          reason: string
          sequence?: never
        }
        Update: {
          action?: string
          actor?: string
          business_key?: string
          contractor_id?: string
          created_at?: string
          id?: string
          reason?: string
          sequence?: never
        }
        Relationships: [
          {
            foreignKeyName: "vendor_retention_hold_events_contractor_id_fkey"
            columns: ["contractor_id"]
            isOneToOne: false
            referencedRelation: "vendor_onboarding"
            referencedColumns: ["contractor_id"]
          },
        ]
      }
      vendor_retention_storage_deletions: {
        Row: {
          created_at: string
          id: string
          request_id: string
          sequence: number
          storage_path: string
        }
        Insert: {
          created_at?: string
          id?: string
          request_id: string
          sequence?: never
          storage_path: string
        }
        Update: {
          created_at?: string
          id?: string
          request_id?: string
          sequence?: never
          storage_path?: string
        }
        Relationships: [
          {
            foreignKeyName: "vendor_retention_storage_deletions_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: true
            referencedRelation: "vendor_retention_deletion_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      vendor_role_decisions: {
        Row: {
          action: string
          actor: string
          auth_user_id: string | null
          business_key: string
          contractor_id: string
          created_at: string
          id: number
          link_decision_key: string | null
          onboarding_revision: number
          outcome: string
        }
        Insert: {
          action: string
          actor: string
          auth_user_id?: string | null
          business_key: string
          contractor_id: string
          created_at?: string
          id?: never
          link_decision_key?: string | null
          onboarding_revision: number
          outcome: string
        }
        Update: {
          action?: string
          actor?: string
          auth_user_id?: string | null
          business_key?: string
          contractor_id?: string
          created_at?: string
          id?: never
          link_decision_key?: string | null
          onboarding_revision?: number
          outcome?: string
        }
        Relationships: [
          {
            foreignKeyName: "vendor_role_decisions_contractor_id_fkey"
            columns: ["contractor_id"]
            isOneToOne: false
            referencedRelation: "vendor_onboarding"
            referencedColumns: ["contractor_id"]
          },
          {
            foreignKeyName: "vendor_role_decisions_link_decision_key_fkey"
            columns: ["link_decision_key"]
            isOneToOne: false
            referencedRelation: "vendor_account_link_decisions"
            referencedColumns: ["business_key"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      add_dispute_submission: {
        Args: {
          _dispute_id: string
          _photo_id?: string
          _request_key: string
          _statement?: string
        }
        Returns: Json
      }
      add_support_note: {
        Args: { _body: string; _request_key: string; _ticket_id: string }
        Returns: Json
      }
      admin_add_request_note: {
        Args: { p_body: string; p_key: string; p_request: string }
        Returns: Json
      }
      admin_archive_package: {
        Args: {
          p_expected_updated_at: string
          p_package: string
          p_reason: string
        }
        Returns: Json
      }
      admin_assign_contractor: {
        Args: { _contractor_id: string; _job_id: string; _reason?: string }
        Returns: undefined
      }
      admin_authorize_platform_promotion: {
        Args: { p_fingerprint: string; p_offer: string; p_reason: string }
        Returns: Json
      }
      admin_cancellation_queue: { Args: never; Returns: Json }
      admin_catalog_visibility_history: { Args: never; Returns: Json }
      admin_clear_package_review: {
        Args: {
          p_expected_updated_at: string
          p_key: string
          p_package: string
          p_reason: string
        }
        Returns: Json
      }
      admin_close_plan_stop_request: {
        Args: { _request_id: string; _resolution: string }
        Returns: Json
      }
      admin_close_quote_exception: {
        Args: { _exception_id: string; _resolution: string }
        Returns: undefined
      }
      admin_correct_package_prices: {
        Args: {
          p_expected_updated_at: string
          p_package: string
          p_prices: Json
          p_reason: string
        }
        Returns: Json
      }
      admin_correct_request_details: {
        Args: {
          p_address: string
          p_city: string
          p_description: string
          p_expected_updated_at: string
          p_key: string
          p_reason: string
          p_request: string
          p_state: string
          p_zip_code: string
        }
        Returns: Json
      }
      admin_create_cadence_visit: {
        Args: {
          _anchor_id: string
          _cadence_date: string
          _local_start: string
          _operation_key: string
          _reason: string
          _series_id: string
          _starts_at: string
        }
        Returns: Json
      }
      admin_create_recurring_visit: {
        Args: {
          _local_start: string
          _operation_key: string
          _reason: string
          _series_id: string
          _starts_at: string
        }
        Returns: Json
      }
      admin_decide_dispute: {
        Args: {
          _dispute_id: string
          _expected_status: Database["public"]["Enums"]["dispute_status"]
          _expected_version: number
          _notes: string
          _request_key: string
          _status: Database["public"]["Enums"]["dispute_status"]
        }
        Returns: Json
      }
      admin_discard_package_draft: {
        Args: { p_draft: string; p_expected_updated_at: string }
        Returns: Json
      }
      admin_draft_from_package: {
        Args: {
          p_expected_updated_at: string
          p_package: string
          p_prices: Json
          p_reason: string
        }
        Returns: Json
      }
      admin_draft_from_template: {
        Args: { p_contractor: string; p_frequency?: string; p_template: string }
        Returns: Json
      }
      admin_fulfillment_queue: { Args: never; Returns: Json }
      admin_get_contractor_linked_email: {
        Args: { _contractor_id: string }
        Returns: string
      }
      admin_link_contractor_to_user: {
        Args: { _contractor_id: string; _email: string }
        Returns: {
          email: string
          user_id: string
        }[]
      }
      admin_list_contractor_contacts: {
        Args: never
        Returns: {
          email: string
          id: string
          phone: string
        }[]
      }
      admin_offer_terms_queue: { Args: never; Returns: Json }
      admin_open_quote_exception: {
        Args: { _job_id: string; _reason: string }
        Returns: string
      }
      admin_operations_summary: { Args: never; Returns: Json }
      admin_package_contents: { Args: { p_contractor?: string }; Returns: Json }
      admin_package_draft_events: { Args: { p_draft: string }; Returns: Json }
      admin_package_drafts: { Args: { p_contractor?: string }; Returns: Json }
      admin_package_price_corrections: {
        Args: { p_contractor: string }
        Returns: Json
      }
      admin_pricing_approval_inventory: { Args: never; Returns: Json }
      admin_promotion_offer_events: { Args: { p_offer: string }; Returns: Json }
      admin_promotion_offers: { Args: never; Returns: Json }
      admin_promotion_reservation_health: { Args: never; Returns: Json }
      admin_propose_replacement: {
        Args: {
          _expected: Json
          _job_id: string
          _local_start: string
          _proposal_key: string
          _reason: string
          _starts_at: string
        }
        Returns: Json
      }
      admin_provider_badge_history: {
        Args: { p_contractor: string }
        Returns: Json
      }
      admin_provider_is_onboarded: {
        Args: { p_contractor: string }
        Returns: boolean
      }
      admin_provider_quality_events: {
        Args: { _contractor_id?: string }
        Returns: Json
      }
      admin_publish_package_draft: {
        Args: {
          p_draft: string
          p_expected_updated_at: string
          p_reason: string
        }
        Returns: Json
      }
      admin_quote_queue: { Args: never; Returns: Json }
      admin_record_appointment: {
        Args: {
          _expected_start?: string
          _job_id: string
          _local_start: string
          _operation_key: string
          _reason?: string
          _starts_at: string
        }
        Returns: Json
      }
      admin_record_fulfillment_follow_up: {
        Args: {
          _item: string
          _job_id: string
          _operation_key: string
          _reason: string
        }
        Returns: Json
      }
      admin_record_quote_review: {
        Args: { _job_id: string; _kind: string; _note: string }
        Returns: string
      }
      admin_record_recurring_anchor: {
        Args: {
          _basis: string
          _expected_anchor_id: string
          _local_start: string
          _operation_key: string
          _reason: string
          _series_id: string
          _starts_at: string
        }
        Returns: Json
      }
      admin_record_waiver_adjustment: {
        Args: {
          _adjustment_key: string
          _expected: Json
          _operation_id: string
          _reason: string
        }
        Returns: Json
      }
      admin_recurring_payment_queue: { Args: never; Returns: Json }
      admin_request_action_history: {
        Args: { p_request: string }
        Returns: Json
      }
      admin_request_draft_email: {
        Args: {
          p_confirm_unknown?: boolean
          p_draft: string
          p_resend: boolean
        }
        Returns: Json
      }
      admin_request_notes: { Args: { p_request: string }; Returns: Json }
      admin_resolve_cadence_date: {
        Args: {
          _anchor_id: string
          _cadence_date: string
          _kind: string
          _occurrence_id: string
          _operation_key: string
          _reason: string
          _series_id: string
        }
        Returns: Json
      }
      admin_resolve_dispute: {
        Args: {
          _dispute_id: string
          _notes: string
          _status: Database["public"]["Enums"]["dispute_status"]
        }
        Returns: undefined
      }
      admin_restore_promotion: {
        Args: { p_reason: string; p_redemption: string }
        Returns: Json
      }
      admin_retire_promotion_offer: {
        Args: { p_offer: string; p_reason: string }
        Returns: Json
      }
      admin_retry_offer_terms_matching: {
        Args: { _reason: string; _request_id: string; _retry_key: string }
        Returns: Json
      }
      admin_return_quote_proposal: {
        Args: { _proposal_id: string; _reason: string }
        Returns: undefined
      }
      admin_reviews: { Args: never; Returns: Json }
      admin_save_package_draft: {
        Args: {
          p_contractor: string
          p_description: string
          p_draft: string
          p_expected_updated_at: string
          p_name: string
          p_prices: Json
          p_service: string
        }
        Returns: Json
      }
      admin_save_package_draft_content: {
        Args: {
          p_content: Json
          p_contractor: string
          p_draft: string
          p_expected_updated_at: string
          p_service: string
          p_target_package: string
        }
        Returns: Json
      }
      admin_save_promotion_offer: {
        Args: { p_expected_updated_at: string; p_offer: string; p_terms: Json }
        Returns: Json
      }
      admin_send_itemized_quote: {
        Args: {
          _expected_revision: number
          _items: Json
          _job_id: string
          _proposal_id?: string
          _reason: string
          _scope: string
        }
        Returns: string
      }
      admin_send_package_draft: {
        Args: { p_draft: string; p_revision: string }
        Returns: Json
      }
      admin_send_promotion_for_vendor_approval: {
        Args: { p_fingerprint: string; p_offer: string }
        Returns: Json
      }
      admin_send_quote: {
        Args: {
          _amount: number
          _expected_revision: number
          _job_id: string
          _reason: string
        }
        Returns: undefined
      }
      admin_set_package_internal_notes: {
        Args: { p_draft?: string; p_notes?: string; p_package?: string }
        Returns: Json
      }
      admin_set_provider_badges: {
        Args: {
          p_badges: string[]
          p_contractor: string
          p_expected_badges: string[]
          p_key: string
          p_reason: string
        }
        Returns: Json
      }
      admin_set_recurring_plan_state: {
        Args: {
          _action: string
          _expected_state: string
          _operation_key: string
          _reason: string
          _series_id: string
        }
        Returns: Json
      }
      admin_start_visit_payment_exception: {
        Args: { _job_id: string; _operation_key: string; _reason: string }
        Returns: Json
      }
      admin_support_queue: {
        Args: { _include_closed?: boolean }
        Returns: Json
      }
      admin_suspend_package: {
        Args: {
          p_expected_updated_at: string
          p_package: string
          p_reason: string
        }
        Returns: Json
      }
      admin_transition_job_status_expected: {
        Args: {
          p_expected_updated_at: string
          p_job: string
          p_key: string
          p_reason: string
          p_to_status: Database["public"]["Enums"]["request_status"]
        }
        Returns: Json
      }
      admin_unlink_contractor: {
        Args: { _contractor_id: string }
        Returns: undefined
      }
      admin_update_support_ticket: {
        Args: {
          _assigned_to?: string
          _expected_version: number
          _next_action?: string
          _reason?: string
          _request_key: string
          _status?: string
          _ticket_id: string
          _unassign?: boolean
        }
        Returns: Json
      }
      admin_vendor_special_offer: {
        Args: { p_contractor: string }
        Returns: string
      }
      admin_waiver_preview: { Args: { _operation_id: string }; Returns: Json }
      appeal_dispute_resolution:
        | { Args: { _dispute_id: string; _reason: string }; Returns: string }
        | {
            Args: {
              _dispute_id: string
              _expected_version: number
              _reason: string
            }
            Returns: string
          }
      appeal_job_review: {
        Args: { _reason: string; _review_id: string }
        Returns: string
      }
      award_points: {
        Args: {
          _delta: number
          _metadata?: Json
          _reason: string
          _source_id?: string
          _source_type: Database["public"]["Enums"]["loyalty_source_type"]
          _user_id: string
        }
        Returns: undefined
      }
      completion_evidence_unverified: {
        Args: never
        Returns: {
          job_id: string
          reference_count: number
          status: Database["public"]["Enums"]["request_status"]
          vendor_completed_at: string
        }[]
      }
      consent_to_provider_fallback: {
        Args: { _request_id: string }
        Returns: string
      }
      contractor_photo_service_options: {
        Args: { p_contractor_id: string }
        Returns: {
          is_applicable: boolean
          service_id: string
          service_name: string
        }[]
      }
      create_job_offer: {
        Args: {
          _contractor_id: string
          _force?: boolean
          _package_id?: string
          _package_tier_id?: string
          _reason?: string
          _request_id: string
        }
        Returns: string
      }
      create_service_occurrence: {
        Args: {
          _occurrence_key: string
          _reason: string
          _scheduled_at: string
          _template_id: string
        }
        Returns: string
      }
      custom_package_price_needs_review: {
        Args: { _package_id: string }
        Returns: boolean
      }
      dispute_detail: { Args: { _job_id: string }; Returns: Json }
      expire_stale_matches: { Args: never; Returns: number }
      find_eligible_packages: {
        Args: {
          _frequency?: string
          _preferred_contractor_id?: string
          _request_id?: string
          _service_id?: string
          _zip_code?: string
        }
        Returns: {
          base_price: number
          contractor_id: string
          contractor_name: string
          effective_price: number
          fixed_score: number
          frequency: string
          freshness_score: number
          median_fixed_price: number
          package_id: string
          package_tier_id: string
          path: string
          preferred: boolean
          price_band_score: number
          profile_score: number
          promotion_id: string
          rank_order: number
          response_score: number
          score_breakdown: Json
          total_score: number
          verification_score: number
        }[]
      }
      find_public_eligible_providers: {
        Args: { _frequency: string; _service_id: string; _zip_code: string }
        Returns: {
          area_hint: string
          badges: string[]
          base_price: number
          contractor_id: string
          contractor_name: string
          effective_price: number
          frequency: string
          logo_url: string
          package_id: string
          package_tier_id: string
          path: string
          promotion_id: string
          rank_order: number
        }[]
      }
      get_completed_job_counts: {
        Args: { _contractor_ids: string[] }
        Returns: {
          completed_jobs: number
          contractor_id: string
        }[]
      }
      get_contractor_contact: {
        Args: { _contractor_id: string }
        Returns: {
          email: string
          phone: string
        }[]
      }
      get_vendor_earnings_metrics: {
        Args: { _contractor_id: string }
        Returns: {
          current_month_earned: number
          current_month_invoice_count: number
          lifetime_earned: number
          missing_payout_count: number
          released_invoice_count: number
          untracked_release_count: number
        }[]
      }
      get_vendor_operational_metrics: {
        Args: { _contractor_id: string }
        Returns: {
          accepted_opportunities: number
          decided_opportunities: number
          median_response_minutes: number
          response_sample_size: number
          win_rate: number
        }[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      homeowner_choose_request_promotion: {
        Args: {
          p_code: string
          p_expected_cents: number
          p_fingerprint: string
          p_key: string
          p_offer: string
          p_request: string
        }
        Returns: Json
      }
      homeowner_confirm_completion: {
        Args: { _completed_at: string; _job_id: string }
        Returns: Json
      }
      homeowner_confirm_job: { Args: { _job_id: string }; Returns: undefined }
      homeowner_dispute_completion:
        | {
            Args: { _completed_at: string; _job_id: string; _reason: string }
            Returns: Json
          }
        | {
            Args: {
              _category: string
              _completed_at: string
              _job_id: string
              _reason: string
            }
            Returns: Json
          }
      homeowner_promotion_options: { Args: { p_payload: Json }; Returns: Json }
      homeowner_raise_dispute:
        | { Args: { _job_id: string; _reason: string }; Returns: string }
        | {
            Args: { _category: string; _job_id: string; _reason: string }
            Returns: string
          }
      homeowner_request_plan_stop: {
        Args: { _reason: string; _request_key: string; _series_id: string }
        Returns: Json
      }
      homeowner_request_promotion: {
        Args: { p_code?: string; p_request: string }
        Returns: Json
      }
      homeowner_respond_offer_terms: {
        Args: {
          _accept: boolean
          _expected: Json
          _reason?: string
          _response_key: string
          _terms_id: string
        }
        Returns: Json
      }
      homeowner_respond_replacement: {
        Args: {
          _accept: boolean
          _expected: Json
          _proposal_id: string
          _reason?: string
          _response_key: string
        }
        Returns: Json
      }
      homeowner_respond_to_quote: {
        Args: { _approve: boolean; _job_id: string; _quote_id?: string }
        Returns: undefined
      }
      intake_record_submission: {
        Args: { p_email_hash: string; p_form: string; p_ip_hash: string }
        Returns: string
      }
      job_cancellation_outcome: { Args: { _job_id: string }; Returns: Json }
      job_cancellation_preview: {
        Args: {
          _initiator?: string
          _job_id: string
          _kind?: string
          _waived?: boolean
        }
        Returns: Json
      }
      job_completion_evidence_visible: {
        Args: { p_bucket: string; p_name: string }
        Returns: boolean
      }
      job_fulfillment: { Args: { _job_id: string }; Returns: Json }
      job_photo_delete_allowed: {
        Args: { p_bucket: string; p_name: string }
        Returns: boolean
      }
      job_schedule: { Args: { _job_id: string }; Returns: Json }
      job_transition_actor_allowed: {
        Args: {
          _actor: string
          _to: Database["public"]["Enums"]["request_status"]
        }
        Returns: boolean
      }
      job_transition_allowed: {
        Args: {
          _from: Database["public"]["Enums"]["request_status"]
          _to: Database["public"]["Enums"]["request_status"]
        }
        Returns: boolean
      }
      log_job_event: {
        Args: {
          _actor?: string
          _job_id: string
          _meta?: Json
          _type: Database["public"]["Enums"]["job_event_type"]
        }
        Returns: undefined
      }
      log_status_rejection: {
        Args: {
          _ctx?: Json
          _from: string
          _job_id: string
          _reason: string
          _to: string
        }
        Returns: undefined
      }
      moderate_job_review: {
        Args: {
          _criterion?: string
          _expected_version?: number
          _reason: string
          _review_id: string
          _state: string
        }
        Returns: Json
      }
      money_approve_review: {
        Args: { p_command: Json; p_reason: string; p_requested_by: string }
        Returns: string
      }
      money_attach_checkout: {
        Args: { p_attempt: string; p_session: string; p_url: string }
        Returns: undefined
      }
      money_authorize_cancellation_refund: {
        Args: {
          p_actor: string
          p_approver: string
          p_operation: string
          p_payment: string
          p_reason: string
        }
        Returns: string
      }
      money_authorize_refund: {
        Args: {
          p_actor: string
          p_approver: string
          p_key: string
          p_obligation: string
          p_payment: string
          p_policy: string
          p_reason: string
          p_service: number
          p_tax: number
          p_tip: number
        }
        Returns: string
      }
      money_card_customer: {
        Args: { p_mode: string; p_user: string }
        Returns: string
      }
      money_claim_checkout_mode: {
        Args: { p_attempt: string; p_mode: string }
        Returns: undefined
      }
      money_claim_plan_checkout_mode: {
        Args: { p_mode: string; p_plan: string }
        Returns: undefined
      }
      money_close_bank_statement: {
        Args: {
          p_actor: string
          p_approver: string
          p_credits: number
          p_debits: number
          p_lines: number
          p_reason: string
          p_statement: string
        }
        Returns: undefined
      }
      money_exclude_event: {
        Args: {
          p_actor: string
          p_approver: string
          p_event: string
          p_evidence: string
          p_reason: string
        }
        Returns: undefined
      }
      money_finance_operations: { Args: never; Returns: Json }
      money_finance_reconciliation: { Args: never; Returns: Json }
      money_flag_checkout: {
        Args: { p_attempt: string; p_code: string }
        Returns: undefined
      }
      money_operator_approve_review: {
        Args: { p_reason: string; p_request: string }
        Returns: Json
      }
      money_operator_dismiss_bank_line: {
        Args: { p_line: string; p_reason: string }
        Returns: Json
      }
      money_operator_execute_review: {
        Args: { p_request: string }
        Returns: Json
      }
      money_operator_import_bank_statement: {
        Args: {
          p_file_fingerprint: string
          p_key: string
          p_lines: Json
          p_period_end: string
          p_period_start: string
        }
        Returns: Json
      }
      money_operator_match_bank_line: {
        Args: { p_line: string; p_movement: string; p_reason: string }
        Returns: Json
      }
      money_operator_place_hold: {
        Args: {
          p_evidence: string
          p_key: string
          p_obligation: string
          p_reason: string
        }
        Returns: Json
      }
      money_operator_record_ach: {
        Args: {
          p_attempt: string
          p_bank_ref: string
          p_evidence: string
          p_key: string
          p_status: string
        }
        Returns: Json
      }
      money_operator_record_readback: {
        Args: {
          p_currency: string
          p_evidence: string
          p_key: string
          p_obligation: string
          p_observed: number
        }
        Returns: Json
      }
      money_operator_reissue_refund: {
        Args: { p_authorization: string; p_reason: string }
        Returns: Json
      }
      money_operator_release_hold: {
        Args: { p_evidence: string; p_hold: string; p_reason: string }
        Returns: Json
      }
      money_operator_replay_event: {
        Args: { p_event: string; p_reason: string }
        Returns: Json
      }
      money_operator_request_ach: {
        Args: {
          p_bank_ref: string
          p_key: string
          p_obligations: string[]
          p_period: string
          p_reason: string
        }
        Returns: Json
      }
      money_operator_request_ach_late_settlement: {
        Args: {
          p_attempt: string
          p_bank_ref: string
          p_evidence: string
          p_key: string
          p_reason: string
        }
        Returns: Json
      }
      money_operator_request_ach_retry: {
        Args: { p_attempt: string; p_key: string; p_reason: string }
        Returns: Json
      }
      money_operator_request_ach_withdrawal: {
        Args: {
          p_attempt: string
          p_evidence: string
          p_key: string
          p_reason: string
        }
        Returns: Json
      }
      money_operator_request_bank_statement_close: {
        Args: { p_key: string; p_reason: string; p_statement: string }
        Returns: Json
      }
      money_operator_request_cancellation_refund: {
        Args: {
          p_key: string
          p_operation: string
          p_payment: string
          p_reason: string
        }
        Returns: Json
      }
      money_operator_request_chargeback: {
        Args: {
          p_dispute: string
          p_key: string
          p_reason: string
          p_service: number
          p_tax: number
          p_tip: number
        }
        Returns: Json
      }
      money_operator_request_late_refund: {
        Args: {
          p_action: string
          p_authorization: string
          p_evidence: string
          p_key: string
          p_reason: string
        }
        Returns: Json
      }
      money_operator_request_payout_recovery: {
        Args: {
          p_amount: number
          p_evidence: string
          p_key: string
          p_kind: string
          p_obligation: string
          p_reason: string
        }
        Returns: Json
      }
      money_operator_request_refund: {
        Args: {
          p_key: string
          p_obligation: string
          p_payment: string
          p_policy: string
          p_reason: string
          p_service: number
          p_tax: number
          p_tip: number
        }
        Returns: Json
      }
      money_operator_request_refund_release: {
        Args: {
          p_authorization: string
          p_evidence: string
          p_key: string
          p_reason: string
        }
        Returns: Json
      }
      money_operator_request_repayment_reversal: {
        Args: {
          p_amount: number
          p_evidence: string
          p_key: string
          p_obligation: string
          p_reason: string
        }
        Returns: Json
      }
      money_operator_request_review: {
        Args: {
          p_evidence?: string
          p_key: string
          p_operation: string
          p_reason: string
          p_subject: string
        }
        Returns: Json
      }
      money_operator_resend_refund: {
        Args: { p_authorization: string; p_reason: string }
        Returns: Json
      }
      money_operator_resolve_bank_line: {
        Args: {
          p_action: string
          p_key: string
          p_line: string
          p_note: string
        }
        Returns: Json
      }
      money_payable: { Args: { p_obligation: string }; Returns: number }
      money_place_hold: {
        Args: {
          p_actor: string
          p_evidence: string
          p_key: string
          p_obligation: string
          p_reason: string
        }
        Returns: string
      }
      money_prepare_ach: {
        Args: {
          p_actor: string
          p_approver: string
          p_bank_ref: string
          p_obligations: string[]
          p_period: string
          p_reason: string
        }
        Returns: string
      }
      money_prepare_checkout: {
        Args: { p_mode: string; p_snapshot: string }
        Returns: {
          amount: number
          attempt_number: number
          business_key: string
          checkout_url: string | null
          completed_at: string | null
          created_at: string
          currency: string
          customer_id: string
          expires_at: string
          failure_code: string | null
          id: string
          mode: string
          obligation_id: string
          snapshot_id: string
          status: string
          stripe_idempotency_key: string
          stripe_payment_id: string | null
          stripe_session_id: string | null
        }
        SetofOptions: {
          from: "*"
          to: "money_checkout_attempts"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      money_prepare_refund: {
        Args: { p_actor: string; p_authorization: string }
        Returns: {
          amount: number
          authorization_id: string
          created_at: string
          idempotency_key: string
          payment_id: string
          prepared_at: string | null
          provider_reference: string | null
          status: string
        }
        SetofOptions: {
          from: "*"
          to: "money_refund_attempts"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      money_preview_cancellation_refund: {
        Args: { p_actor: string; p_operation: string; p_payment: string }
        Returns: Json
      }
      money_preview_commercial_source: {
        Args: { p_request: string }
        Returns: Json
      }
      money_process_event: { Args: { p_event: string }; Returns: string }
      money_process_payment_event: {
        Args: { p_event: string }
        Returns: string
      }
      money_publish_snapshot: {
        Args: {
          p_actor: string
          p_approver: string
          p_request: string
          p_terms: Json
        }
        Returns: string
      }
      money_receive_event: {
        Args: { p_id: string; p_payload: Json; p_type: string }
        Returns: undefined
      }
      money_reconcile_replacement: {
        Args: {
          p_actor: string
          p_approver: string
          p_decision: string
          p_operation: string
          p_reason: string
        }
        Returns: {
          approved_by: string
          captured: number
          created_at: string
          created_by: string
          id: string
          obligation_id: string
          operation_id: string
          original_contractor_id: string
          reason: string
          replacement_contractor_id: string
          replacement_decision_id: string
          snapshot_id: string
          source_hash: string
        }
        SetofOptions: {
          from: "*"
          to: "money_replacement_reconciliations"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      money_record_ach: {
        Args: {
          p_actor: string
          p_attempt: string
          p_bank_ref: string
          p_evidence: string
          p_key: string
          p_status: string
        }
        Returns: undefined
      }
      money_record_ach_late_settlement: {
        Args: {
          p_actor: string
          p_approver: string
          p_attempt: string
          p_bank_ref: string
          p_evidence: string
          p_reason: string
        }
        Returns: string
      }
      money_record_completion: {
        Args: {
          p_confirmed: string
          p_homeowner: string
          p_obligation: string
          p_source: string
        }
        Returns: undefined
      }
      money_record_payout_recovery: {
        Args: {
          p_actor: string
          p_amount: number
          p_approver: string
          p_evidence: string
          p_key: string
          p_kind: string
          p_obligation: string
          p_owed: number
          p_reason: string
        }
        Returns: string
      }
      money_record_processor_cost: {
        Args: {
          p_amount: number
          p_evidence: string
          p_obligation: string
          p_reference: string
        }
        Returns: undefined
      }
      money_record_reconciliation: {
        Args: {
          p_currency: string
          p_evidence: string
          p_key: string
          p_obligation: string
          p_observed: number
        }
        Returns: boolean
      }
      money_record_refund_late_failure: {
        Args: {
          p_actor: string
          p_approver: string
          p_authorization: string
          p_evidence: string
          p_key: string
          p_reason: string
          p_reference: string
        }
        Returns: string
      }
      money_record_refund_readback: {
        Args: {
          p_actor: string
          p_amount: number
          p_authorization: string
          p_reference: string
          p_status: string
        }
        Returns: Json
      }
      money_record_refund_result: {
        Args: {
          p_amount: number
          p_authorization: string
          p_reference: string
          p_status: string
        }
        Returns: undefined
      }
      money_record_repayment_reversal: {
        Args: {
          p_actor: string
          p_amount: number
          p_approver: string
          p_evidence: string
          p_key: string
          p_obligation: string
          p_reason: string
          p_returnable: number
        }
        Returns: string
      }
      money_refund_readback_target: {
        Args: { p_actor: string; p_authorization: string }
        Returns: Json
      }
      money_release_late_refund: {
        Args: {
          p_actor: string
          p_approver: string
          p_authorization: string
          p_evidence: string
          p_key: string
          p_reason: string
          p_reference: string
        }
        Returns: string
      }
      money_release_refund: {
        Args: {
          p_actor: string
          p_approver: string
          p_authorization: string
          p_evidence: string
          p_reason: string
          p_reference: string
        }
        Returns: string
      }
      money_replay_event: {
        Args: { p_actor: string; p_event: string; p_reason: string }
        Returns: string
      }
      money_require_finance: { Args: { p_actor: string }; Returns: undefined }
      money_require_review: {
        Args: { p_actor: string; p_approver: string; p_command: Json }
        Returns: undefined
      }
      money_resend_late_refund: {
        Args: {
          p_actor: string
          p_approver: string
          p_authorization: string
          p_key: string
          p_reason: string
          p_reference: string
        }
        Returns: number
      }
      money_resolve_chargeback_loss: {
        Args: {
          p_actor: string
          p_approver: string
          p_dispute: string
          p_reason: string
          p_service: number
          p_tax: number
          p_tip: number
        }
        Returns: undefined
      }
      money_resolve_hold: {
        Args: {
          p_actor: string
          p_evidence: string
          p_hold: string
          p_reason: string
        }
        Returns: undefined
      }
      money_resolve_reconciliation: {
        Args: {
          p_actor: string
          p_approver: string
          p_observation: string
          p_reason: string
        }
        Returns: undefined
      }
      money_retained_parts: {
        Args: { p_obligation: string }
        Returns: {
          service: number
          tax: number
          tip: number
        }[]
      }
      money_retry_ach: {
        Args: { p_actor: string; p_approver: string; p_item: string }
        Returns: string
      }
      money_save_card_customer: {
        Args: { p_customer: string; p_mode: string; p_user: string }
        Returns: string
      }
      money_withdraw_ach: {
        Args: {
          p_actor: string
          p_approver: string
          p_attempt: string
          p_evidence: string
          p_reason: string
          p_status: string
        }
        Returns: string
      }
      my_support_tickets: { Args: never; Returns: Json }
      notify_user: {
        Args: {
          _body: string
          _contractor_id?: string
          _link: string
          _request_id?: string
          _severity: string
          _title: string
          _type: string
          _user_id: string
        }
        Returns: undefined
      }
      offer_next_for_request: { Args: { _request_id: string }; Returns: string }
      open_support_ticket: {
        Args: {
          _description: string
          _job_id?: string
          _request_key: string
          _subject: string
        }
        Returns: Json
      }
      post_support_message: {
        Args: { _body: string; _request_key: string; _ticket_id: string }
        Returns: Json
      }
      preview_service_request_selections: {
        Args: { p_payload: Json }
        Returns: Json
      }
      pricing_claim_draft_email: {
        Args: { p_draft: string; p_mode: string }
        Returns: Json
      }
      pricing_preview_content: {
        Args: {
          p_addons: Json
          p_answers: Json
          p_content: Json
          p_frequency: string
          p_service: string
          p_tier: string
        }
        Returns: Json
      }
      pricing_preview_draft: {
        Args: {
          p_addons: Json
          p_answers: Json
          p_draft: string
          p_frequency: string
          p_tier: string
        }
        Returns: Json
      }
      pricing_record_draft_email: {
        Args: {
          p_claim: string
          p_draft: string
          p_error?: string
          p_outcome: string
          p_provider_id?: string
        }
        Returns: Json
      }
      pricing_server_now: { Args: never; Returns: string }
      promotion_offer_example: {
        Args: { p_eligible_cents: number; p_offer: string }
        Returns: Json
      }
      provider_invitation_open: {
        Args: { p_attempt: string; p_key_hash: string; p_source: string }
        Returns: Json
      }
      provider_invitation_set_open_key: {
        Args: { p_attempt: string; p_key_hash: string; p_source: string }
        Returns: undefined
      }
      public_provider_reviews: {
        Args: { _contractor_id: string; _limit?: number }
        Returns: Json
      }
      public_review_summaries: {
        Args: { _contractor_ids: string[] }
        Returns: {
          average_rating: number
          contractor_id: string
          review_count: number
        }[]
      }
      r0_accept_provider_access: { Args: { p_attempt: string }; Returns: Json }
      r0_acknowledge_application_notification: {
        Args: { p_application: string; p_reason: string }
        Returns: Json
      }
      r0_application_notification_overview: { Args: never; Returns: Json }
      r0_bind_provider_access: {
        Args: {
          p_attempt: string
          p_contractor: string
          p_key: string
          p_reason: string
        }
        Returns: Json
      }
      r0_claim_application_notification: {
        Args: { p_application: string; p_mode: string }
        Returns: Json
      }
      r0_claim_provider_access: { Args: { p_attempt: string }; Returns: Json }
      r0_close_provider_access: {
        Args: { p_attempt: string; p_reason: string; p_status: string }
        Returns: Json
      }
      r0_email_allowed: {
        Args: { p_class: string; p_email: string }
        Returns: boolean
      }
      r0_excluded_provider_ids: { Args: never; Returns: string[] }
      r0_finish_provider_access: {
        Args: { p_actor?: string; p_attempt: string; p_auth_user?: string }
        Returns: undefined
      }
      r0_interest_retention_status: { Args: never; Returns: Json }
      r0_invitation_attention: { Args: never; Returns: Json }
      r0_issue_link_token: {
        Args: { p_email: string; p_kind?: string; p_purpose: string }
        Returns: string
      }
      r0_legacy_review_status: { Args: { p_contractor: string }; Returns: Json }
      r0_manage_interest: {
        Args: {
          p_action: string
          p_first_name?: string
          p_service_ids?: string[]
          p_still_exploring?: boolean
          p_token: string
          p_zip?: string
        }
        Returns: Json
      }
      r0_my_interest: { Args: never; Returns: Json }
      r0_my_provider_listing: { Args: never; Returns: Json }
      r0_my_trial_access: { Args: never; Returns: Json }
      r0_prepare_provider_access: {
        Args: {
          p_contractor: string
          p_existing_account?: string
          p_expires: string
          p_key: string
        }
        Returns: Json
      }
      r0_provider_access_overview: {
        Args: { p_contractor: string }
        Returns: Json
      }
      r0_provider_access_queue: { Args: never; Returns: Json }
      r0_provider_access_status: { Args: { p_attempt: string }; Returns: Json }
      r0_provider_listable: { Args: { p_contractor: string }; Returns: boolean }
      r0_public_listing_inventory: { Args: never; Returns: Json }
      r0_public_providers: {
        Args: { p_contractor?: string }
        Returns: {
          badges: string[]
          bio: string
          id: string
          location: string
          logo_url: string
          name: string
          our_promise: string
          services: string[]
          special_offer: string
          tagline: string
          verified_specialty: string
          video_url: string
          website: string
          years_experience: number
        }[]
      }
      r0_record_application_notification: {
        Args: {
          p_application: string
          p_claim: string
          p_error?: string
          p_outcome: string
          p_provider_id?: string
        }
        Returns: Json
      }
      r0_record_email_suppression: {
        Args: { p_email: string; p_reason: string; p_scope: string }
        Returns: undefined
      }
      r0_record_provider_contact: {
        Args: {
          p_confirmation: string
          p_contractor: string
          p_email: string
          p_key: string
          p_reason: string
        }
        Returns: Json
      }
      r0_record_r2_opening: {
        Args: { p_occurred_at: string; p_reason: string }
        Returns: Json
      }
      r0_refuse_provider_access: {
        Args: {
          p_actor: string
          p_attempt: string
          p_code: string
          p_existing_account?: string
        }
        Returns: undefined
      }
      r0_release_provider_access: {
        Args: { p_contractor: string; p_key: string; p_reason: string }
        Returns: Json
      }
      r0_request_application_notification_resend: {
        Args: { p_application: string; p_confirm_unknown?: boolean }
        Returns: Json
      }
      r0_run_interest_retention: { Args: { p_limit?: number }; Returns: Json }
      r0_save_my_interest: {
        Args: {
          p_first_name: string
          p_kind: string
          p_service_ids: string[]
          p_still_exploring: boolean
          p_zip: string
        }
        Returns: Json
      }
      r0_set_interest_hold: {
        Args: {
          p_email: string
          p_hold: boolean
          p_kind: string
          p_reason: string
        }
        Returns: Json
      }
      r0_set_my_marketing: { Args: { p_opted_in: boolean }; Returns: Json }
      r0_set_public_listing_exclusion: {
        Args: { p_contractor: string; p_excluded: boolean; p_reason: string }
        Returns: Json
      }
      r0_set_trial_admission: {
        Args: {
          p_allowed: boolean
          p_homeowner: string
          p_reason: string
          p_service: string
          p_zip: string
        }
        Returns: undefined
      }
      r0_start_existing_provider_review: {
        Args: {
          p_application: string
          p_contractor: string
          p_expected_version: string
          p_key: string
          p_reason: string
        }
        Returns: Json
      }
      r0_start_legacy_provider_review: {
        Args: { p_contractor: string; p_key: string; p_reason: string }
        Returns: Json
      }
      r0_submit_interest: {
        Args: {
          p_email: string
          p_first_name: string
          p_kind: string
          p_marketing: boolean
          p_service_ids: string[]
          p_still_exploring: boolean
          p_zip: string
        }
        Returns: Json
      }
      r0_unsubscribe_marketing: { Args: { p_token: string }; Returns: Json }
      r0_withdraw_my_interest: { Args: { p_kind: string }; Returns: Json }
      r0_zip_in_lee: { Args: { p_zip: string }; Returns: boolean }
      record_job_operation: {
        Args: {
          _expected?: Json
          _initiator?: string
          _job_id: string
          _kind: string
          _operation_key: string
          _reason: string
          _scheduled_at?: string
          _waived?: boolean
        }
        Returns: Json
      }
      record_provider_replacement_decision: {
        Args: { p_key: string; p_operation: string; p_reason: string }
        Returns: {
          actor_id: string
          created_at: string
          decision_key: string
          id: string
          matching_evidence: Json
          operation_id: string
          outcome: string
          reason: string
        }
        SetofOptions: {
          from: "*"
          to: "money_provider_replacement_decisions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      recurring_plan_stop_preview: {
        Args: { _series_id: string }
        Returns: Json
      }
      recurring_series: { Args: { _series_id: string }; Returns: Json }
      release_job_match: {
        Args: {
          _contractor_id: string
          _job_id: string
          _outcome: string
          _reason: string
        }
        Returns: undefined
      }
      resolve_package_tier_price: {
        Args: { p_package_id: string; p_tier_id: string }
        Returns: {
          base_price: number
          effective_price: number
          promotion_id: string
          promotion_label: string
        }[]
      }
      respond_to_reschedule_request: {
        Args: {
          _accept: boolean
          _expected: Json
          _job_id: string
          _reason?: string
          _request_id: string
          _response_key: string
        }
        Returns: Json
      }
      revise_job_review: {
        Args: {
          _comment: string
          _expected_revision?: number
          _rating: number
          _reason: string
          _review_id: string
        }
        Returns: Json
      }
      run_lifecycle_batch: {
        Args: { _actor_id?: string; _run_id: string }
        Returns: Json
      }
      service_review: { Args: { _job_id: string }; Returns: Json }
      bulk_contractor_gallery_services: {
        Args: {
          p_contractor_id: string
          p_gallery_ids: string[]
          p_mode: string
          p_service_ids: string[]
        }
        Returns: {
          gallery_id: string
          service_ids: string[]
        }[]
      }
      save_contractor_gallery_caption: {
        Args: {
          p_caption: string
          p_expected_caption: string | null
          p_gallery_id: string
        }
        Returns: string | null
      }
      reorder_contractor_gallery: {
        Args: {
          p_contractor_id: string
          p_expected_ids: string[]
          p_ordered_ids: string[]
        }
        Returns: string[]
      }
      create_contractor_gallery_pair: {
        Args: {
          p_after_id: string
          p_before_id: string
          p_contractor_id: string
          p_title: string
        }
        Returns: {
          after_id: string
          before_id: string
          contractor_id: string
          id: string
          title: string
        }
        SetofOptions: {
          from: "*"
          to: "contractor_gallery_pairs"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      remove_contractor_gallery_pair: {
        Args: { p_pair_id: string }
        Returns: undefined
      }
      set_contractor_gallery_photo_services: {
        Args: { p_gallery_id: string; p_service_ids: string[] }
        Returns: string[]
      }
      set_completion_evidence_rule: {
        Args: { _minimum_photos: number; _reason: string; _service_id: string }
        Returns: undefined
      }
      start_job: {
        Args: { _job_id: string; _operation_key: string; _reason?: string }
        Returns: Json
      }
      start_request_matching: { Args: { _request_id: string }; Returns: string }
      submit_job_review: {
        Args: { _comment: string; _job_id: string; _rating: number }
        Returns: {
          review_id: string
          visibility: Database["public"]["Enums"]["review_visibility"]
        }[]
      }
      submit_service_requests: {
        Args: { p_payload: Json; p_submission_key: string }
        Returns: Json
      }
      support_ticket_detail: { Args: { _ticket_id: string }; Returns: Json }
      tier_for_points: {
        Args: { _pts: number }
        Returns: Database["public"]["Enums"]["loyalty_tier"]
      }
      track_google_prompt: {
        Args: { _clicked: boolean; _review_id: string }
        Returns: undefined
      }
      transition_job_status: {
        Args: {
          _job_id: string
          _metadata?: Json
          _reason?: string
          _to_status: Database["public"]["Enums"]["request_status"]
        }
        Returns: Database["public"]["Enums"]["request_status"]
      }
      vendor_accept_invitation: {
        Args: { p_attempt: string }
        Returns: undefined
      }
      vendor_accept_job: { Args: { _job_id: string }; Returns: undefined }
      vendor_account_link_overview: {
        Args: { p_contractor: string }
        Returns: Json
      }
      vendor_application_attach_documents: {
        Args: { p_application: string; p_paths: string[] }
        Returns: Json
      }
      vendor_application_retention_overview: {
        Args: { p_application: string }
        Returns: Json
      }
      vendor_application_retention_prepare: {
        Args: {
          p_action: string
          p_application: string
          p_key: string
          p_path: string
          p_reason: string
        }
        Returns: Json
      }
      vendor_application_retention_queue: { Args: never; Returns: Json }
      vendor_application_retention_record: {
        Args: {
          p_action: string
          p_application: string
          p_key: string
          p_path: string
          p_reason: string
        }
        Returns: Json
      }
      vendor_approve_package_draft: {
        Args: { p_draft: string; p_revision: string }
        Returns: Json
      }
      vendor_approve_promotion_offer: {
        Args: { p_fingerprint: string; p_offer: string }
        Returns: Json
      }
      vendor_authorize_renewal_upload: {
        Args: { p_contractor?: string; p_kind: string }
        Returns: Json
      }
      vendor_begin_review: {
        Args: { p_contractor: string; p_version: string }
        Returns: undefined
      }
      vendor_bind_invited_account: {
        Args: {
          p_attempt: string
          p_contractor: string
          p_expected_revision: number
          p_key: string
          p_reason: string
        }
        Returns: Json
      }
      vendor_bind_requirement_evidence: {
        Args: {
          p_contractor: string
          p_evidence: string
          p_requirement: string
        }
        Returns: undefined
      }
      vendor_category_evidence_current: {
        Args: { p_at?: string; p_contractor: string }
        Returns: boolean
      }
      vendor_checklist_exceptions: {
        Args: { p_contractor: string }
        Returns: Json
      }
      vendor_claim_invitation: { Args: { p_attempt: string }; Returns: Json }
      vendor_close_application: {
        Args: {
          p_application: string
          p_key: string
          p_outcome: string
          p_reason: string
        }
        Returns: Json
      }
      vendor_close_dispatched_invitation: {
        Args: { p_attempt: string; p_reason: string; p_status: string }
        Returns: undefined
      }
      vendor_complete_job: {
        Args: { _job_id: string; _photo_urls: string[] }
        Returns: undefined
      }
      vendor_compliance_operations: { Args: never; Returns: Json }
      vendor_create_compliance_requirement: {
        Args: {
          p_description: string
          p_effective: string
          p_expires?: string
          p_kind: string
          p_requirement_version: string
          p_service: string
          p_zip: string
        }
        Returns: string
      }
      vendor_decide_onboarding: {
        Args: {
          p_action: string
          p_contractor: string
          p_expected_revision: number
          p_key: string
          p_reason: string
        }
        Returns: number
      }
      vendor_decline_job: {
        Args: { _job_id: string; _reason?: string }
        Returns: undefined
      }
      vendor_decline_promotion_offer: {
        Args: { p_fingerprint: string; p_note: string; p_offer: string }
        Returns: Json
      }
      vendor_decline_renewal_document: {
        Args: { p_document: string; p_key: string; p_note: string }
        Returns: Json
      }
      vendor_document_retention_queue: { Args: never; Returns: Json }
      vendor_evidence_current: {
        Args: { p_at: string; p_contractor: string }
        Returns: boolean
      }
      vendor_evidence_renewal_queue: { Args: never; Returns: Json }
      vendor_finalize_cutover: {
        Args: { p_reason: string }
        Returns: undefined
      }
      vendor_finish_invitation: {
        Args: { p_actor?: string; p_attempt: string; p_auth_user?: string }
        Returns: undefined
      }
      vendor_invitation_overview: {
        Args: { p_contractor: string }
        Returns: Json
      }
      vendor_invitation_status: { Args: { p_attempt: string }; Returns: Json }
      vendor_is_eligible: { Args: { p_contractor: string }; Returns: boolean }
      vendor_link_existing_account: {
        Args: {
          p_auth_user: string
          p_contractor: string
          p_expected_revision: number
          p_key: string
          p_reason: string
        }
        Returns: Json
      }
      vendor_my_package_price_corrections: { Args: never; Returns: Json }
      vendor_onboarding_checklist: {
        Args: { p_contractor: string }
        Returns: Json
      }
      vendor_onboarding_intake_status: {
        Args: { p_application: string }
        Returns: Json
      }
      vendor_own_compliance_status: { Args: never; Returns: Json }
      vendor_own_earnings: { Args: never; Returns: Json }
      vendor_own_evidence_renewal: { Args: never; Returns: Json }
      vendor_own_renewal_documents: { Args: never; Returns: Json }
      vendor_package_approvals: { Args: never; Returns: Json }
      vendor_package_archives: { Args: { p_contractor: string }; Returns: Json }
      vendor_package_revisions: {
        Args: { p_packages: string[] }
        Returns: {
          in_use: boolean
          is_head: boolean
          package_id: string
          package_revision: string
        }[]
      }
      vendor_place_application_retention_hold: {
        Args: { p_application: string; p_key: string; p_reason: string }
        Returns: Json
      }
      vendor_place_retention_hold: {
        Args: { p_contractor: string; p_key: string; p_reason: string }
        Returns: Json
      }
      vendor_prepare_invitation: {
        Args: { p_contractor: string; p_expires: string; p_key: string }
        Returns: string
      }
      vendor_prepare_renewal_retention: {
        Args: {
          p_action: string
          p_document: string
          p_key: string
          p_reason: string
        }
        Returns: Json
      }
      vendor_promotion_offers: { Args: never; Returns: Json }
      vendor_propose_quote: {
        Args: {
          _expected_revision: number
          _items: Json
          _job_id: string
          _scope: string
        }
        Returns: string
      }
      vendor_record_checklist_evidence: {
        Args: {
          p_accepted: string
          p_contractor: string
          p_expires?: string
          p_key?: string
          p_kind: string
          p_reference: string
          p_requirement: string
          p_supersedes?: string
        }
        Returns: Json
      }
      vendor_record_checklist_exception: {
        Args: {
          p_approver: string
          p_contractor: string
          p_follow_up_due: string
          p_key?: string
          p_kind: string
          p_reason: string
          p_supersedes?: string
        }
        Returns: Json
      }
      vendor_record_cutover_decision: {
        Args: { p_contractor: string; p_disposition: string; p_reason: string }
        Returns: undefined
      }
      vendor_record_evidence: {
        Args: {
          p_accepted: string
          p_contractor: string
          p_expires: string
          p_kind: string
          p_ref: string
          p_requirement: string
          p_supersedes?: string
        }
        Returns: string
      }
      vendor_record_invitation: {
        Args: {
          p_attempt: string
          p_evidence: string
          p_ref: string
          p_status: string
        }
        Returns: undefined
      }
      vendor_record_legacy_invitation: {
        Args: {
          p_attempt: string
          p_evidence: string
          p_ref: string
          p_status: string
        }
        Returns: undefined
      }
      vendor_record_renewal_retention: {
        Args: {
          p_action: string
          p_document: string
          p_key: string
          p_reason: string
        }
        Returns: Json
      }
      vendor_record_requirement_document: {
        Args: {
          p_accepted: string
          p_contractor: string
          p_document_path: string
          p_expires: string
          p_requirement: string
          p_supersedes?: string
        }
        Returns: string
      }
      vendor_refuse_invitation: {
        Args: {
          p_actor: string
          p_attempt: string
          p_code: string
          p_existing_account?: string
        }
        Returns: undefined
      }
      vendor_release_application_retention_hold: {
        Args: { p_application: string; p_key: string; p_reason: string }
        Returns: Json
      }
      vendor_release_linked_account: {
        Args: {
          p_contractor: string
          p_expected_revision: number
          p_key: string
          p_reason: string
        }
        Returns: Json
      }
      vendor_release_retention_hold: {
        Args: { p_contractor: string; p_key: string; p_reason: string }
        Returns: Json
      }
      vendor_renewal_document_overview: {
        Args: { p_contractor: string }
        Returns: Json
      }
      vendor_renewal_document_queue: { Args: never; Returns: Json }
      vendor_renewal_upload_retention_prepare: {
        Args: {
          p_action: string
          p_key: string
          p_path: string
          p_reason: string
        }
        Returns: Json
      }
      vendor_renewal_upload_retention_record: {
        Args: {
          p_action: string
          p_key: string
          p_path: string
          p_reason: string
        }
        Returns: Json
      }
      vendor_request_package_changes: {
        Args: { p_draft: string; p_note: string; p_revision: string }
        Returns: Json
      }
      vendor_require_operator: { Args: never; Returns: string }
      vendor_retention_deletion_requested: {
        Args: { p_bucket: string; p_name: string }
        Returns: boolean
      }
      vendor_retention_storage_delete_allowed: {
        Args: { p_bucket: string; p_name: string }
        Returns: boolean
      }
      vendor_save_package: {
        Args: {
          p_content: Json
          p_expected_revision: string
          p_package: string
          p_publish: boolean
          p_save_key: string
        }
        Returns: Json
      }
      vendor_set_package_active: {
        Args: {
          p_active: boolean
          p_expected_updated_at: string
          p_package: string
        }
        Returns: Json
      }
      vendor_start_onboarding_review: {
        Args: {
          p_application: string
          p_expected_version: string
          p_key: string
          p_reason: string
        }
        Returns: Json
      }
      vendor_submit_renewal_document: {
        Args: { p_contractor?: string; p_path: string }
        Returns: Json
      }
    }
    Enums: {
      app_role:
        | "admin"
        | "moderator"
        | "user"
        | "homeowner"
        | "vendor"
        | "business"
      dispute_status: "open" | "vendor_contacted" | "resolved" | "escalated"
      invoice_status:
        | "draft"
        | "sent"
        | "paid"
        | "overdue"
        | "cancelled"
        | "refunded"
        | "pending"
        | "pending_release"
        | "released"
        | "disputed"
      job_event_type:
        | "job_completed_by_vendor"
        | "confirmation_sent"
        | "confirmation_received"
        | "dispute_opened"
        | "dispute_resolved"
        | "review_requested"
        | "review_submitted"
        | "vendor_reminder_sent"
        | "auto_completed_by_timer"
        | "flagged_for_admin_review"
        | "match_offered"
        | "match_declined"
        | "match_expired"
        | "match_reassigned"
        | "status_changed"
      job_payment_status: "pending" | "captured" | "released" | "refunded"
      loyalty_source_type:
        | "review"
        | "job"
        | "bundle"
        | "referral"
        | "redemption"
        | "profile"
        | "adjustment"
      loyalty_tier: "bronze" | "silver" | "gold" | "platinum"
      redemption_status: "pending" | "fulfilled" | "cancelled"
      request_status:
        | "pending"
        | "matched"
        | "quoted"
        | "scheduled"
        | "in_progress"
        | "pending_review"
        | "completed"
        | "cancelled"
        | "vendor_completed"
        | "homeowner_confirmed"
        | "disputed"
        | "resolved"
        | "review_requested"
        | "reviewed"
        | "closed"
      review_visibility: "internal_only" | "eligible_for_google"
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      app_role: [
        "admin",
        "moderator",
        "user",
        "homeowner",
        "vendor",
        "business",
      ],
      dispute_status: ["open", "vendor_contacted", "resolved", "escalated"],
      invoice_status: [
        "draft",
        "sent",
        "paid",
        "overdue",
        "cancelled",
        "refunded",
        "pending",
        "pending_release",
        "released",
        "disputed",
      ],
      job_event_type: [
        "job_completed_by_vendor",
        "confirmation_sent",
        "confirmation_received",
        "dispute_opened",
        "dispute_resolved",
        "review_requested",
        "review_submitted",
        "vendor_reminder_sent",
        "auto_completed_by_timer",
        "flagged_for_admin_review",
        "match_offered",
        "match_declined",
        "match_expired",
        "match_reassigned",
        "status_changed",
      ],
      job_payment_status: ["pending", "captured", "released", "refunded"],
      loyalty_source_type: [
        "review",
        "job",
        "bundle",
        "referral",
        "redemption",
        "profile",
        "adjustment",
      ],
      loyalty_tier: ["bronze", "silver", "gold", "platinum"],
      redemption_status: ["pending", "fulfilled", "cancelled"],
      request_status: [
        "pending",
        "matched",
        "quoted",
        "scheduled",
        "in_progress",
        "pending_review",
        "completed",
        "cancelled",
        "vendor_completed",
        "homeowner_confirmed",
        "disputed",
        "resolved",
        "review_requested",
        "reviewed",
        "closed",
      ],
      review_visibility: ["internal_only", "eligible_for_google"],
    },
  },
} as const

