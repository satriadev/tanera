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
    PostgrestVersion: "14.18"
  }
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
      agreement_signatures: {
        Row: {
          agreement_id: string
          ip_hash: string | null
          signed_at: string
          signer_id: string
        }
        Insert: {
          agreement_id: string
          ip_hash?: string | null
          signed_at?: string
          signer_id: string
        }
        Update: {
          agreement_id?: string
          ip_hash?: string | null
          signed_at?: string
          signer_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "agreement_signatures_agreement_id_fkey"
            columns: ["agreement_id"]
            isOneToOne: false
            referencedRelation: "agreements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agreement_signatures_signer_id_fkey"
            columns: ["signer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      agreements: {
        Row: {
          created_at: string
          created_by: string
          delivery_method: Database["public"]["Enums"]["delivery_method"]
          id: string
          locked_at: string | null
          note: string | null
          scheduled_at: string | null
          state: Database["public"]["Enums"]["agreement_state"]
          superseded_by: string | null
          terms: Json
          transaction_id: string
          updated_at: string
          version: number
        }
        Insert: {
          created_at?: string
          created_by: string
          delivery_method: Database["public"]["Enums"]["delivery_method"]
          id?: string
          locked_at?: string | null
          note?: string | null
          scheduled_at?: string | null
          state?: Database["public"]["Enums"]["agreement_state"]
          superseded_by?: string | null
          terms: Json
          transaction_id: string
          updated_at?: string
          version?: number
        }
        Update: {
          created_at?: string
          created_by?: string
          delivery_method?: Database["public"]["Enums"]["delivery_method"]
          id?: string
          locked_at?: string | null
          note?: string | null
          scheduled_at?: string | null
          state?: Database["public"]["Enums"]["agreement_state"]
          superseded_by?: string | null
          terms?: Json
          transaction_id?: string
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "agreements_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agreements_superseded_by_fkey"
            columns: ["superseded_by"]
            isOneToOne: false
            referencedRelation: "agreements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agreements_transaction_id_fkey"
            columns: ["transaction_id"]
            isOneToOne: false
            referencedRelation: "transactions"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_rate_limit_events: {
        Row: {
          created_at: string
          feature: string
          id: number
          user_id: string
        }
        Insert: {
          created_at?: string
          feature: string
          id?: number
          user_id: string
        }
        Update: {
          created_at?: string
          feature?: string
          id?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_rate_limit_events_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_usage_logs: {
        Row: {
          created_at: string
          error_code: string | null
          estimated_cost_idr: number
          feature: string
          id: number
          input_tokens: number
          latency_ms: number | null
          model: string
          ok: boolean
          output_tokens: number
          user_id: string | null
        }
        Insert: {
          created_at?: string
          error_code?: string | null
          estimated_cost_idr?: number
          feature: string
          id?: number
          input_tokens?: number
          latency_ms?: number | null
          model: string
          ok: boolean
          output_tokens?: number
          user_id?: string | null
        }
        Update: {
          created_at?: string
          error_code?: string | null
          estimated_cost_idr?: number
          feature?: string
          id?: number
          input_tokens?: number
          latency_ms?: number | null
          model?: string
          ok?: boolean
          output_tokens?: number
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ai_usage_logs_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      badges: {
        Row: {
          code: string
          criteria: Json
          description: string
          name: string
          sort_order: number
        }
        Insert: {
          code: string
          criteria?: Json
          description: string
          name: string
          sort_order?: number
        }
        Update: {
          code?: string
          criteria?: Json
          description?: string
          name?: string
          sort_order?: number
        }
        Relationships: []
      }
      barter_offer_items: {
        Row: {
          created_at: string
          id: string
          inventory_item_id: string | null
          item_name_snapshot: string
          offer_id: string
          quantity: number
          reference_value_per_unit_snapshot: number
          unit_snapshot: Database["public"]["Enums"]["listing_unit"]
        }
        Insert: {
          created_at?: string
          id?: string
          inventory_item_id?: string | null
          item_name_snapshot: string
          offer_id: string
          quantity: number
          reference_value_per_unit_snapshot: number
          unit_snapshot: Database["public"]["Enums"]["listing_unit"]
        }
        Update: {
          created_at?: string
          id?: string
          inventory_item_id?: string | null
          item_name_snapshot?: string
          offer_id?: string
          quantity?: number
          reference_value_per_unit_snapshot?: number
          unit_snapshot?: Database["public"]["Enums"]["listing_unit"]
        }
        Relationships: [
          {
            foreignKeyName: "barter_offer_items_inventory_item_id_fkey"
            columns: ["inventory_item_id"]
            isOneToOne: false
            referencedRelation: "inventory_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "barter_offer_items_offer_id_fkey"
            columns: ["offer_id"]
            isOneToOne: false
            referencedRelation: "barter_offers"
            referencedColumns: ["id"]
          },
        ]
      }
      barter_offers: {
        Row: {
          arbiter_model: string | null
          arbiter_raw: Json | null
          balance_payer_id: string | null
          balance_payment_amount: number
          created_at: string
          gap_amount: number
          gap_percent: number
          id: string
          offered_value_total: number
          recommendation: Json | null
          recommendation_kind: Database["public"]["Enums"]["barter_recommendation_kind"]
          requested_quantity: number
          requested_value_total: number
          transaction_id: string
          updated_at: string
          verdict: Database["public"]["Enums"]["barter_verdict"]
          warning_acknowledged: boolean
        }
        Insert: {
          arbiter_model?: string | null
          arbiter_raw?: Json | null
          balance_payer_id?: string | null
          balance_payment_amount?: number
          created_at?: string
          gap_amount: number
          gap_percent: number
          id?: string
          offered_value_total: number
          recommendation?: Json | null
          recommendation_kind?: Database["public"]["Enums"]["barter_recommendation_kind"]
          requested_quantity: number
          requested_value_total: number
          transaction_id: string
          updated_at?: string
          verdict: Database["public"]["Enums"]["barter_verdict"]
          warning_acknowledged?: boolean
        }
        Update: {
          arbiter_model?: string | null
          arbiter_raw?: Json | null
          balance_payer_id?: string | null
          balance_payment_amount?: number
          created_at?: string
          gap_amount?: number
          gap_percent?: number
          id?: string
          offered_value_total?: number
          recommendation?: Json | null
          recommendation_kind?: Database["public"]["Enums"]["barter_recommendation_kind"]
          requested_quantity?: number
          requested_value_total?: number
          transaction_id?: string
          updated_at?: string
          verdict?: Database["public"]["Enums"]["barter_verdict"]
          warning_acknowledged?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "barter_offers_balance_payer_id_fkey"
            columns: ["balance_payer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "barter_offers_transaction_id_fkey"
            columns: ["transaction_id"]
            isOneToOne: true
            referencedRelation: "transactions"
            referencedColumns: ["id"]
          },
        ]
      }
      categories: {
        Row: {
          created_at: string
          default_unit: Database["public"]["Enums"]["listing_unit"]
          id: string
          name: string
          parent_id: string | null
          reference_price_per_unit: number
          slug: string
          sort_order: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          default_unit: Database["public"]["Enums"]["listing_unit"]
          id?: string
          name: string
          parent_id?: string | null
          reference_price_per_unit: number
          slug: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          default_unit?: Database["public"]["Enums"]["listing_unit"]
          id?: string
          name?: string
          parent_id?: string | null
          reference_price_per_unit?: number
          slug?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "categories_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_messages: {
        Row: {
          agreement_id: string | null
          attachment_path: string | null
          body: string | null
          created_at: string
          id: string
          kind: Database["public"]["Enums"]["chat_message_kind"]
          sender_id: string | null
          thread_id: string
        }
        Insert: {
          agreement_id?: string | null
          attachment_path?: string | null
          body?: string | null
          created_at?: string
          id?: string
          kind?: Database["public"]["Enums"]["chat_message_kind"]
          sender_id?: string | null
          thread_id: string
        }
        Update: {
          agreement_id?: string | null
          attachment_path?: string | null
          body?: string | null
          created_at?: string
          id?: string
          kind?: Database["public"]["Enums"]["chat_message_kind"]
          sender_id?: string | null
          thread_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_messages_agreement_id_fkey"
            columns: ["agreement_id"]
            isOneToOne: false
            referencedRelation: "agreements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_messages_thread_id_fkey"
            columns: ["thread_id"]
            isOneToOne: false
            referencedRelation: "chat_threads"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_threads: {
        Row: {
          buyer_id: string
          buyer_last_read_at: string | null
          created_at: string
          id: string
          last_message_at: string | null
          listing_id: string
          supplier_id: string
          supplier_last_read_at: string | null
          transaction_id: string | null
          updated_at: string
        }
        Insert: {
          buyer_id: string
          buyer_last_read_at?: string | null
          created_at?: string
          id?: string
          last_message_at?: string | null
          listing_id: string
          supplier_id: string
          supplier_last_read_at?: string | null
          transaction_id?: string | null
          updated_at?: string
        }
        Update: {
          buyer_id?: string
          buyer_last_read_at?: string | null
          created_at?: string
          id?: string
          last_message_at?: string | null
          listing_id?: string
          supplier_id?: string
          supplier_last_read_at?: string | null
          transaction_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_threads_buyer_id_fkey"
            columns: ["buyer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_threads_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "listings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_threads_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_threads_transaction_id_fkey"
            columns: ["transaction_id"]
            isOneToOne: false
            referencedRelation: "transactions"
            referencedColumns: ["id"]
          },
        ]
      }
      deliveries: {
        Row: {
          created_at: string
          destination_point: unknown
          direction: Database["public"]["Enums"]["delivery_direction"]
          distance_m: number | null
          eta_at: string | null
          id: string
          method: Database["public"]["Enums"]["delivery_method"]
          origin_point: unknown
          received_at: string | null
          scheduled_at: string | null
          status: Database["public"]["Enums"]["delivery_status"]
          transaction_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          destination_point?: unknown
          direction: Database["public"]["Enums"]["delivery_direction"]
          distance_m?: number | null
          eta_at?: string | null
          id?: string
          method: Database["public"]["Enums"]["delivery_method"]
          origin_point?: unknown
          received_at?: string | null
          scheduled_at?: string | null
          status?: Database["public"]["Enums"]["delivery_status"]
          transaction_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          destination_point?: unknown
          direction?: Database["public"]["Enums"]["delivery_direction"]
          distance_m?: number | null
          eta_at?: string | null
          id?: string
          method?: Database["public"]["Enums"]["delivery_method"]
          origin_point?: unknown
          received_at?: string | null
          scheduled_at?: string | null
          status?: Database["public"]["Enums"]["delivery_status"]
          transaction_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "deliveries_transaction_id_fkey"
            columns: ["transaction_id"]
            isOneToOne: false
            referencedRelation: "transactions"
            referencedColumns: ["id"]
          },
        ]
      }
      delivery_events: {
        Row: {
          accuracy_m: number | null
          actor_id: string | null
          approx_point: unknown
          created_at: string
          delivery_id: string
          id: number
          kind: string
          note: string | null
          status: Database["public"]["Enums"]["delivery_status"]
        }
        Insert: {
          accuracy_m?: number | null
          actor_id?: string | null
          approx_point?: unknown
          created_at?: string
          delivery_id: string
          id?: number
          kind?: string
          note?: string | null
          status: Database["public"]["Enums"]["delivery_status"]
        }
        Update: {
          accuracy_m?: number | null
          actor_id?: string | null
          approx_point?: unknown
          created_at?: string
          delivery_id?: string
          id?: number
          kind?: string
          note?: string | null
          status?: Database["public"]["Enums"]["delivery_status"]
        }
        Relationships: [
          {
            foreignKeyName: "delivery_events_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "delivery_events_delivery_id_fkey"
            columns: ["delivery_id"]
            isOneToOne: false
            referencedRelation: "deliveries"
            referencedColumns: ["id"]
          },
        ]
      }
      escrow_ledger: {
        Row: {
          actor_id: string | null
          amount: number
          created_at: string
          id: number
          kind: Database["public"]["Enums"]["ledger_entry_kind"]
          payment_id: string | null
          reason: string
          transaction_id: string
        }
        Insert: {
          actor_id?: string | null
          amount: number
          created_at?: string
          id?: number
          kind: Database["public"]["Enums"]["ledger_entry_kind"]
          payment_id?: string | null
          reason: string
          transaction_id: string
        }
        Update: {
          actor_id?: string | null
          amount?: number
          created_at?: string
          id?: number
          kind?: Database["public"]["Enums"]["ledger_entry_kind"]
          payment_id?: string | null
          reason?: string
          transaction_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "escrow_ledger_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "escrow_ledger_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "payments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "escrow_ledger_transaction_id_fkey"
            columns: ["transaction_id"]
            isOneToOne: false
            referencedRelation: "transactions"
            referencedColumns: ["id"]
          },
        ]
      }
      escrow_release_warnings: {
        Row: {
          transaction_id: string
          warned_at: string
        }
        Insert: {
          transaction_id: string
          warned_at?: string
        }
        Update: {
          transaction_id?: string
          warned_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "escrow_release_warnings_transaction_id_fkey"
            columns: ["transaction_id"]
            isOneToOne: true
            referencedRelation: "transactions"
            referencedColumns: ["id"]
          },
        ]
      }
      feature_flags: {
        Row: {
          enabled: boolean
          key: string
          note: string | null
          updated_at: string
        }
        Insert: {
          enabled?: boolean
          key: string
          note?: string | null
          updated_at?: string
        }
        Update: {
          enabled?: boolean
          key?: string
          note?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      forum_comments: {
        Row: {
          ai_model: string | null
          author_id: string | null
          body: string
          created_at: string
          id: string
          is_ai: boolean
          parent_id: string | null
          post_id: string
          updated_at: string
          upvote_count: number
        }
        Insert: {
          ai_model?: string | null
          author_id?: string | null
          body: string
          created_at?: string
          id?: string
          is_ai?: boolean
          parent_id?: string | null
          post_id: string
          updated_at?: string
          upvote_count?: number
        }
        Update: {
          ai_model?: string | null
          author_id?: string | null
          body?: string
          created_at?: string
          id?: string
          is_ai?: boolean
          parent_id?: string | null
          post_id?: string
          updated_at?: string
          upvote_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "forum_comments_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "forum_comments_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "forum_comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "forum_comments_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "forum_posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "forum_comments_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "forum_weekly_hits"
            referencedColumns: ["post_id"]
          },
        ]
      }
      forum_posts: {
        Row: {
          accepted_comment_id: string | null
          ai_answered_at: string | null
          ai_attempts: number
          approx_point: unknown
          author_id: string
          body: string
          category_id: string | null
          comment_count: number
          created_at: string
          diagnosis_id: string | null
          id: string
          image_path: string | null
          kind: Database["public"]["Enums"]["forum_post_kind"]
          state: Database["public"]["Enums"]["forum_post_state"]
          title: string
          updated_at: string
          upvote_count: number
        }
        Insert: {
          accepted_comment_id?: string | null
          ai_answered_at?: string | null
          ai_attempts?: number
          approx_point?: unknown
          author_id: string
          body: string
          category_id?: string | null
          comment_count?: number
          created_at?: string
          diagnosis_id?: string | null
          id?: string
          image_path?: string | null
          kind: Database["public"]["Enums"]["forum_post_kind"]
          state?: Database["public"]["Enums"]["forum_post_state"]
          title: string
          updated_at?: string
          upvote_count?: number
        }
        Update: {
          accepted_comment_id?: string | null
          ai_answered_at?: string | null
          ai_attempts?: number
          approx_point?: unknown
          author_id?: string
          body?: string
          category_id?: string | null
          comment_count?: number
          created_at?: string
          diagnosis_id?: string | null
          id?: string
          image_path?: string | null
          kind?: Database["public"]["Enums"]["forum_post_kind"]
          state?: Database["public"]["Enums"]["forum_post_state"]
          title?: string
          updated_at?: string
          upvote_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "forum_posts_accepted_comment_fk"
            columns: ["accepted_comment_id"]
            isOneToOne: false
            referencedRelation: "forum_comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "forum_posts_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "forum_posts_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "forum_posts_diagnosis_fk"
            columns: ["diagnosis_id"]
            isOneToOne: false
            referencedRelation: "plant_diagnoses"
            referencedColumns: ["id"]
          },
        ]
      }
      forum_votes: {
        Row: {
          created_at: string
          target_id: string
          target_type: Database["public"]["Enums"]["vote_target"]
          user_id: string
        }
        Insert: {
          created_at?: string
          target_id: string
          target_type: Database["public"]["Enums"]["vote_target"]
          user_id: string
        }
        Update: {
          created_at?: string
          target_id?: string
          target_type?: Database["public"]["Enums"]["vote_target"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "forum_votes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_items: {
        Row: {
          category_id: string
          created_at: string
          id: string
          image_path: string | null
          linked_listing_id: string | null
          name: string
          note: string | null
          owner_id: string
          quantity: number
          reference_value_per_unit: number
          unit: Database["public"]["Enums"]["listing_unit"]
          updated_at: string
        }
        Insert: {
          category_id: string
          created_at?: string
          id?: string
          image_path?: string | null
          linked_listing_id?: string | null
          name: string
          note?: string | null
          owner_id: string
          quantity?: number
          reference_value_per_unit: number
          unit: Database["public"]["Enums"]["listing_unit"]
          updated_at?: string
        }
        Update: {
          category_id?: string
          created_at?: string
          id?: string
          image_path?: string | null
          linked_listing_id?: string | null
          name?: string
          note?: string | null
          owner_id?: string
          quantity?: number
          reference_value_per_unit?: number
          unit?: Database["public"]["Enums"]["listing_unit"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "inventory_items_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_items_linked_listing_id_fkey"
            columns: ["linked_listing_id"]
            isOneToOne: false
            referencedRelation: "listings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_items_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      listing_images: {
        Row: {
          ai_quality_note: string | null
          created_at: string
          id: string
          listing_id: string
          sort_order: number
          storage_path: string
        }
        Insert: {
          ai_quality_note?: string | null
          created_at?: string
          id?: string
          listing_id: string
          sort_order?: number
          storage_path: string
        }
        Update: {
          ai_quality_note?: string | null
          created_at?: string
          id?: string
          listing_id?: string
          sort_order?: number
          storage_path?: string
        }
        Relationships: [
          {
            foreignKeyName: "listing_images_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "listings"
            referencedColumns: ["id"]
          },
        ]
      }
      listings: {
        Row: {
          approx_point: unknown
          area_label: string | null
          barter_reference_value: number | null
          category_id: string
          created_at: string
          description: string | null
          harvest_date: string | null
          id: string
          price_per_unit: number | null
          quantity_available: number
          quantity_reserved: number
          status: Database["public"]["Enums"]["listing_status"]
          supplier_id: string
          title: string
          trade_mode: Database["public"]["Enums"]["trade_mode"]
          unit: Database["public"]["Enums"]["listing_unit"]
          updated_at: string
          view_count: number
        }
        Insert: {
          approx_point?: unknown
          area_label?: string | null
          barter_reference_value?: number | null
          category_id: string
          created_at?: string
          description?: string | null
          harvest_date?: string | null
          id?: string
          price_per_unit?: number | null
          quantity_available?: number
          quantity_reserved?: number
          status?: Database["public"]["Enums"]["listing_status"]
          supplier_id: string
          title: string
          trade_mode: Database["public"]["Enums"]["trade_mode"]
          unit: Database["public"]["Enums"]["listing_unit"]
          updated_at?: string
          view_count?: number
        }
        Update: {
          approx_point?: unknown
          area_label?: string | null
          barter_reference_value?: number | null
          category_id?: string
          created_at?: string
          description?: string | null
          harvest_date?: string | null
          id?: string
          price_per_unit?: number | null
          quantity_available?: number
          quantity_reserved?: number
          status?: Database["public"]["Enums"]["listing_status"]
          supplier_id?: string
          title?: string
          trade_mode?: Database["public"]["Enums"]["trade_mode"]
          unit?: Database["public"]["Enums"]["listing_unit"]
          updated_at?: string
          view_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "listings_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "listings_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      logistics_advices: {
        Row: {
          created_at: string
          delivery_id: string
          id: string
          model: string | null
          severity: string
          shown_at: string | null
          summary: string
          tips: Json
          weather_snapshot_id: string | null
        }
        Insert: {
          created_at?: string
          delivery_id: string
          id?: string
          model?: string | null
          severity?: string
          shown_at?: string | null
          summary: string
          tips?: Json
          weather_snapshot_id?: string | null
        }
        Update: {
          created_at?: string
          delivery_id?: string
          id?: string
          model?: string | null
          severity?: string
          shown_at?: string | null
          summary?: string
          tips?: Json
          weather_snapshot_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "logistics_advices_delivery_id_fkey"
            columns: ["delivery_id"]
            isOneToOne: false
            referencedRelation: "deliveries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "logistics_advices_weather_snapshot_id_fkey"
            columns: ["weather_snapshot_id"]
            isOneToOne: false
            referencedRelation: "weather_snapshots"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_preferences: {
        Row: {
          chat: boolean
          forum: boolean
          transaction: boolean
          updated_at: string
          user_id: string
          weather: boolean
        }
        Insert: {
          chat?: boolean
          forum?: boolean
          transaction?: boolean
          updated_at?: string
          user_id: string
          weather?: boolean
        }
        Update: {
          chat?: boolean
          forum?: boolean
          transaction?: boolean
          updated_at?: string
          user_id?: string
          weather?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "notification_preferences_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          body: string | null
          created_at: string
          id: string
          kind: Database["public"]["Enums"]["notification_kind"]
          link_path: string
          read_at: string | null
          title: string
          user_id: string
        }
        Insert: {
          body?: string | null
          created_at?: string
          id?: string
          kind: Database["public"]["Enums"]["notification_kind"]
          link_path: string
          read_at?: string | null
          title: string
          user_id: string
        }
        Update: {
          body?: string | null
          created_at?: string
          id?: string
          kind?: Database["public"]["Enums"]["notification_kind"]
          link_path?: string
          read_at?: string | null
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      payments: {
        Row: {
          amount: number
          created_at: string
          id: string
          method: string | null
          paid_at: string | null
          provider: string
          provider_order_id: string
          provider_transaction_id: string | null
          raw_notification: Json | null
          status: Database["public"]["Enums"]["payment_status"]
          transaction_id: string
          updated_at: string
        }
        Insert: {
          amount: number
          created_at?: string
          id?: string
          method?: string | null
          paid_at?: string | null
          provider?: string
          provider_order_id: string
          provider_transaction_id?: string | null
          raw_notification?: Json | null
          status?: Database["public"]["Enums"]["payment_status"]
          transaction_id: string
          updated_at?: string
        }
        Update: {
          amount?: number
          created_at?: string
          id?: string
          method?: string | null
          paid_at?: string | null
          provider?: string
          provider_order_id?: string
          provider_transaction_id?: string | null
          raw_notification?: Json | null
          status?: Database["public"]["Enums"]["payment_status"]
          transaction_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payments_transaction_id_fkey"
            columns: ["transaction_id"]
            isOneToOne: false
            referencedRelation: "transactions"
            referencedColumns: ["id"]
          },
        ]
      }
      plant_diagnoses: {
        Row: {
          cause_summary: string | null
          condition_name: string | null
          confidence: number | null
          context_input: Json | null
          created_at: string
          handling_notes: Json | null
          id: string
          image_hash: string | null
          image_path: string
          low_confidence: boolean
          marked_helpful: boolean | null
          mode: Database["public"]["Enums"]["diagnosis_mode"]
          model: string
          observations: Json | null
          prevention: string | null
          retake_guidance: Json | null
          sellability: Database["public"]["Enums"]["harvest_sellability"] | null
          shelf_life_days: number | null
          steps: Json | null
          user_id: string
        }
        Insert: {
          cause_summary?: string | null
          condition_name?: string | null
          confidence?: number | null
          context_input?: Json | null
          created_at?: string
          handling_notes?: Json | null
          id?: string
          image_hash?: string | null
          image_path: string
          low_confidence?: boolean
          marked_helpful?: boolean | null
          mode: Database["public"]["Enums"]["diagnosis_mode"]
          model: string
          observations?: Json | null
          prevention?: string | null
          retake_guidance?: Json | null
          sellability?:
            | Database["public"]["Enums"]["harvest_sellability"]
            | null
          shelf_life_days?: number | null
          steps?: Json | null
          user_id: string
        }
        Update: {
          cause_summary?: string | null
          condition_name?: string | null
          confidence?: number | null
          context_input?: Json | null
          created_at?: string
          handling_notes?: Json | null
          id?: string
          image_hash?: string | null
          image_path?: string
          low_confidence?: boolean
          marked_helpful?: boolean | null
          mode?: Database["public"]["Enums"]["diagnosis_mode"]
          model?: string
          observations?: Json | null
          prevention?: string | null
          retake_guidance?: Json | null
          sellability?:
            | Database["public"]["Enums"]["harvest_sellability"]
            | null
          shelf_life_days?: number | null
          steps?: Json | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "plant_diagnoses_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      price_references: {
        Row: {
          category_id: string
          fetched_at: string
          id: string
          observed_at: string
          price_avg: number
          price_max: number
          price_min: number
          region_code: string
          source: string
          unit: Database["public"]["Enums"]["listing_unit"]
        }
        Insert: {
          category_id: string
          fetched_at?: string
          id?: string
          observed_at: string
          price_avg: number
          price_max: number
          price_min: number
          region_code: string
          source: string
          unit: Database["public"]["Enums"]["listing_unit"]
        }
        Update: {
          category_id?: string
          fetched_at?: string
          id?: string
          observed_at?: string
          price_avg?: number
          price_max?: number
          price_min?: number
          region_code?: string
          source?: string
          unit?: Database["public"]["Enums"]["listing_unit"]
        }
        Relationships: [
          {
            foreignKeyName: "price_references_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          approx_point: unknown
          area_label: string | null
          avatar_url: string | null
          bio: string | null
          completed_barters: number
          completed_transactions: number
          created_at: string
          education_score: number
          full_name: string | null
          honesty_score: number
          id: string
          interested_categories: string[]
          onboarded_at: string | null
          phone: string | null
          quality_score: number
          role: Database["public"]["Enums"]["app_role"]
          search_radius_m: number
          trust_score: number
          updated_at: string
          username: string | null
        }
        Insert: {
          approx_point?: unknown
          area_label?: string | null
          avatar_url?: string | null
          bio?: string | null
          completed_barters?: number
          completed_transactions?: number
          created_at?: string
          education_score?: number
          full_name?: string | null
          honesty_score?: number
          id: string
          interested_categories?: string[]
          onboarded_at?: string | null
          phone?: string | null
          quality_score?: number
          role?: Database["public"]["Enums"]["app_role"]
          search_radius_m?: number
          trust_score?: number
          updated_at?: string
          username?: string | null
        }
        Update: {
          approx_point?: unknown
          area_label?: string | null
          avatar_url?: string | null
          bio?: string | null
          completed_barters?: number
          completed_transactions?: number
          created_at?: string
          education_score?: number
          full_name?: string | null
          honesty_score?: number
          id?: string
          interested_categories?: string[]
          onboarded_at?: string | null
          phone?: string | null
          quality_score?: number
          role?: Database["public"]["Enums"]["app_role"]
          search_radius_m?: number
          trust_score?: number
          updated_at?: string
          username?: string | null
        }
        Relationships: []
      }
      reports: {
        Row: {
          created_at: string
          handled_at: string | null
          handled_by: string | null
          id: string
          note: string | null
          reason: string
          reporter_id: string
          status: Database["public"]["Enums"]["report_status"]
          target_id: string
          target_type: Database["public"]["Enums"]["report_target"]
          updated_at: string
        }
        Insert: {
          created_at?: string
          handled_at?: string | null
          handled_by?: string | null
          id?: string
          note?: string | null
          reason: string
          reporter_id: string
          status?: Database["public"]["Enums"]["report_status"]
          target_id: string
          target_type: Database["public"]["Enums"]["report_target"]
          updated_at?: string
        }
        Update: {
          created_at?: string
          handled_at?: string | null
          handled_by?: string | null
          id?: string
          note?: string | null
          reason?: string
          reporter_id?: string
          status?: Database["public"]["Enums"]["report_status"]
          target_id?: string
          target_type?: Database["public"]["Enums"]["report_target"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "reports_handled_by_fkey"
            columns: ["handled_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reports_reporter_id_fkey"
            columns: ["reporter_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      reviews: {
        Row: {
          ai_advice_helpful: boolean | null
          body: string | null
          created_at: string
          honesty_rating: number
          id: string
          quality_rating: number
          reviewee_id: string
          reviewer_id: string
          transaction_id: string
        }
        Insert: {
          ai_advice_helpful?: boolean | null
          body?: string | null
          created_at?: string
          honesty_rating: number
          id?: string
          quality_rating: number
          reviewee_id: string
          reviewer_id: string
          transaction_id: string
        }
        Update: {
          ai_advice_helpful?: boolean | null
          body?: string | null
          created_at?: string
          honesty_rating?: number
          id?: string
          quality_rating?: number
          reviewee_id?: string
          reviewer_id?: string
          transaction_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reviews_reviewee_id_fkey"
            columns: ["reviewee_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reviews_reviewer_id_fkey"
            columns: ["reviewer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reviews_transaction_id_fkey"
            columns: ["transaction_id"]
            isOneToOne: true
            referencedRelation: "transactions"
            referencedColumns: ["id"]
          },
        ]
      }
      transaction_events: {
        Row: {
          actor_id: string | null
          created_at: string
          from_status: Database["public"]["Enums"]["transaction_status"] | null
          id: number
          note: string | null
          to_status: Database["public"]["Enums"]["transaction_status"]
          transaction_id: string
        }
        Insert: {
          actor_id?: string | null
          created_at?: string
          from_status?: Database["public"]["Enums"]["transaction_status"] | null
          id?: number
          note?: string | null
          to_status: Database["public"]["Enums"]["transaction_status"]
          transaction_id: string
        }
        Update: {
          actor_id?: string | null
          created_at?: string
          from_status?: Database["public"]["Enums"]["transaction_status"] | null
          id?: number
          note?: string | null
          to_status?: Database["public"]["Enums"]["transaction_status"]
          transaction_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "transaction_events_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transaction_events_transaction_id_fkey"
            columns: ["transaction_id"]
            isOneToOne: false
            referencedRelation: "transactions"
            referencedColumns: ["id"]
          },
        ]
      }
      transactions: {
        Row: {
          buyer_id: string
          cancel_reason: string | null
          cancelled_by: string | null
          completed_at: string | null
          created_at: string
          current_agreement_id: string | null
          escrow_state: Database["public"]["Enums"]["escrow_state"]
          id: string
          listing_id: string
          quantity: number | null
          service_fee: number
          status: Database["public"]["Enums"]["transaction_status"]
          supplier_id: string
          total_amount: number
          type: Database["public"]["Enums"]["transaction_type"]
          unit_price: number | null
          updated_at: string
        }
        Insert: {
          buyer_id: string
          cancel_reason?: string | null
          cancelled_by?: string | null
          completed_at?: string | null
          created_at?: string
          current_agreement_id?: string | null
          escrow_state?: Database["public"]["Enums"]["escrow_state"]
          id?: string
          listing_id: string
          quantity?: number | null
          service_fee?: number
          status?: Database["public"]["Enums"]["transaction_status"]
          supplier_id: string
          total_amount?: number
          type: Database["public"]["Enums"]["transaction_type"]
          unit_price?: number | null
          updated_at?: string
        }
        Update: {
          buyer_id?: string
          cancel_reason?: string | null
          cancelled_by?: string | null
          completed_at?: string | null
          created_at?: string
          current_agreement_id?: string | null
          escrow_state?: Database["public"]["Enums"]["escrow_state"]
          id?: string
          listing_id?: string
          quantity?: number | null
          service_fee?: number
          status?: Database["public"]["Enums"]["transaction_status"]
          supplier_id?: string
          total_amount?: number
          type?: Database["public"]["Enums"]["transaction_type"]
          unit_price?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "transactions_buyer_id_fkey"
            columns: ["buyer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transactions_cancelled_by_fkey"
            columns: ["cancelled_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transactions_current_agreement_fk"
            columns: ["current_agreement_id"]
            isOneToOne: false
            referencedRelation: "agreements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transactions_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "listings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transactions_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      trust_score_events: {
        Row: {
          component: Database["public"]["Enums"]["trust_component"]
          created_at: string
          delta: number
          id: number
          reason: string
          ref_id: string | null
          ref_type: string | null
          source: Database["public"]["Enums"]["trust_event_source"]
          user_id: string
        }
        Insert: {
          component: Database["public"]["Enums"]["trust_component"]
          created_at?: string
          delta: number
          id?: number
          reason: string
          ref_id?: string | null
          ref_type?: string | null
          source: Database["public"]["Enums"]["trust_event_source"]
          user_id: string
        }
        Update: {
          component?: Database["public"]["Enums"]["trust_component"]
          created_at?: string
          delta?: number
          id?: number
          reason?: string
          ref_id?: string | null
          ref_type?: string | null
          source?: Database["public"]["Enums"]["trust_event_source"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "trust_score_events_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_badges: {
        Row: {
          badge_code: string
          earned_at: string
          user_id: string
        }
        Insert: {
          badge_code: string
          earned_at?: string
          user_id: string
        }
        Update: {
          badge_code?: string
          earned_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_badges_badge_code_fkey"
            columns: ["badge_code"]
            isOneToOne: false
            referencedRelation: "badges"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "user_badges_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_blocks: {
        Row: {
          blocked_id: string
          blocker_id: string
          created_at: string
        }
        Insert: {
          blocked_id: string
          blocker_id: string
          created_at?: string
        }
        Update: {
          blocked_id?: string
          blocker_id?: string
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_blocks_blocked_id_fkey"
            columns: ["blocked_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_blocks_blocker_id_fkey"
            columns: ["blocker_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_private_locations: {
        Row: {
          address_detail_encrypted: string | null
          created_at: string
          precise_point_encrypted: string
          updated_at: string
          user_id: string
        }
        Insert: {
          address_detail_encrypted?: string | null
          created_at?: string
          precise_point_encrypted: string
          updated_at?: string
          user_id: string
        }
        Update: {
          address_detail_encrypted?: string | null
          created_at?: string
          precise_point_encrypted?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_private_locations_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      villages: {
        Row: {
          code: string
          lat: number
          lng: number
          point: unknown
        }
        Insert: {
          code: string
          lat: number
          lng: number
          point: unknown
        }
        Update: {
          code?: string
          lat?: number
          lng?: number
          point?: unknown
        }
        Relationships: []
      }
      weather_snapshots: {
        Row: {
          delivery_id: string | null
          fetched_at: string
          forecast: Json
          grid_cell: string
          id: string
          provider: string
          valid_from: string
          valid_to: string
        }
        Insert: {
          delivery_id?: string | null
          fetched_at?: string
          forecast: Json
          grid_cell: string
          id?: string
          provider: string
          valid_from: string
          valid_to: string
        }
        Update: {
          delivery_id?: string | null
          fetched_at?: string
          forecast?: Json
          grid_cell?: string
          id?: string
          provider?: string
          valid_from?: string
          valid_to?: string
        }
        Relationships: [
          {
            foreignKeyName: "weather_snapshots_delivery_id_fkey"
            columns: ["delivery_id"]
            isOneToOne: false
            referencedRelation: "deliveries"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      forum_weekly_hits: {
        Row: {
          last_voted_at: string | null
          post_id: string | null
          weekly_upvotes: number | null
        }
        Relationships: []
      }
    }
    Functions: {
      accept_forum_answer: {
        Args: { p_comment_id: string; p_post_id: string }
        Returns: undefined
      }
      advance_delivery: {
        Args: {
          p_accuracy_m?: number
          p_delivery_id: string
          p_lat?: number
          p_lng?: number
          p_note?: string
          p_to_status: Database["public"]["Enums"]["delivery_status"]
        }
        Returns: Database["public"]["Enums"]["delivery_status"]
      }
      ai_feature_known: { Args: { p_feature: string }; Returns: boolean }
      ai_usage_current_month: {
        Args: never
        Returns: {
          call_count: number
          estimated_cost_idr: number
          failed_count: number
          feature: string
          input_tokens: number
          output_tokens: number
        }[]
      }
      apply_completed_stock: {
        Args: { p_transaction_id: string }
        Returns: undefined
      }
      assert_can_trade: { Args: { p_user_id: string }; Returns: undefined }
      assert_escrow_balanced: {
        Args: { p_transaction_id: string }
        Returns: undefined
      }
      badge_criteria_met: {
        Args: {
          p_accepted_answers: number
          p_completed: number
          p_completed_barters: number
          p_criteria: Json
          p_trust: number
        }
        Returns: boolean
      }
      cancel_transaction: {
        Args: { p_reason: string; p_transaction_id: string }
        Returns: undefined
      }
      confirm_receipt: {
        Args: { p_transaction_id: string }
        Returns: Database["public"]["Enums"]["transaction_status"]
      }
      consume_ai_quota: {
        Args: {
          p_daily: number
          p_feature: string
          p_hourly: number
          p_user_id?: string
        }
        Returns: boolean
      }
      coverage_areas: {
        Args: { p_limit?: number }
        Returns: {
          approx_lat: number
          approx_lng: number
          area_label: string
          listing_count: number
        }[]
      }
      create_notification: {
        Args: {
          p_body?: string
          p_kind: Database["public"]["Enums"]["notification_kind"]
          p_link_path: string
          p_title: string
          p_user_id: string
        }
        Returns: string
      }
      create_payment: {
        Args: { p_order_id: string; p_transaction_id: string }
        Returns: {
          amount: number
          payment_id: string
        }[]
      }
      current_app_role: {
        Args: never
        Returns: Database["public"]["Enums"]["app_role"]
      }
      decrypted_point: {
        Args: { p_user_id: string }
        Returns: {
          point: unknown
        }[]
      }
      delivery_event_points: {
        Args: { p_transaction_id: string }
        Returns: {
          event_id: number
          lat: number
          lng: number
        }[]
      }
      delivery_point_from_input: {
        Args: { p_lat: number; p_lng: number }
        Returns: unknown
      }
      delivery_points: {
        Args: { p_transaction_id: string }
        Returns: {
          delivery_id: string
          destination_lat: number
          destination_lng: number
          origin_lat: number
          origin_lng: number
        }[]
      }
      escrow_autorelease_due: { Args: { p_hours?: number }; Returns: number }
      escrow_autorelease_warnings: {
        Args: { p_release_hours?: number; p_warn_hours?: number }
        Returns: number
      }
      escrow_balance: {
        Args: { p_transaction_id: string }
        Returns: {
          remaining: number
          total_fee: number
          total_held: number
          total_released: number
        }[]
      }
      format_quantity: { Args: { p_value: number }; Returns: string }
      get_counterparty_address: {
        Args: { p_transaction_id: string }
        Returns: {
          address_detail: string
          full_name: string
          lat: number
          lng: number
          phone: string
        }[]
      }
      get_own_location: {
        Args: never
        Returns: {
          address_detail: string
          lat: number
          lng: number
        }[]
      }
      get_price_range: {
        Args: { p_category_id: string; p_region_code?: string }
        Returns: {
          is_internal_fallback: boolean
          observed_at: string
          price_avg: number
          price_max: number
          price_min: number
          source: string
          unit: Database["public"]["Enums"]["listing_unit"]
        }[]
      }
      has_app_role: {
        Args: { p_roles: Database["public"]["Enums"]["app_role"][] }
        Returns: boolean
      }
      hold_escrow: {
        Args: { p_payment_id: string; p_transaction_id: string }
        Returns: undefined
      }
      is_agreement_party: {
        Args: { p_agreement_id: string; p_user_id?: string }
        Returns: boolean
      }
      is_blocked_between: {
        Args: { p_a: string; p_b: string }
        Returns: boolean
      }
      is_email_verified: { Args: never; Returns: boolean }
      is_thread_party: {
        Args: { p_thread_id: string; p_user_id?: string }
        Returns: boolean
      }
      is_transaction_party: {
        Args: { p_transaction_id: string; p_user_id?: string }
        Returns: boolean
      }
      latest_public_listings: {
        Args: { p_limit?: number }
        Returns: {
          area_label: string
          category_name: string
          id: string
          image_path: string
          price_per_unit: number
          quantity_available: number
          supplier_name: string
          supplier_trust_score: number
          title: string
          trade_mode: Database["public"]["Enums"]["trade_mode"]
          unit: Database["public"]["Enums"]["listing_unit"]
        }[]
      }
      location_encryption_key: { Args: never; Returns: string }
      logistics_advice_input: {
        Args: { p_delivery_id: string }
        Returns: {
          delivery_id: string
          destination_adm4: string
          destination_lat: number
          destination_lng: number
          direction: Database["public"]["Enums"]["delivery_direction"]
          distance_m: number
          has_advice: boolean
          method: Database["public"]["Enums"]["delivery_method"]
          origin_adm4: string
          origin_lat: number
          origin_lng: number
          receiver_id: string
          scheduled_at: string
          sender_id: string
          status: Database["public"]["Enums"]["delivery_status"]
          transaction_id: string
        }[]
      }
      logistics_advice_pending: {
        Args: { p_limit?: number }
        Returns: string[]
      }
      mark_thread_read: { Args: { p_thread_id: string }; Returns: undefined }
      my_search_origin: {
        Args: never
        Returns: {
          lat: number
          lng: number
          radius_m: number
        }[]
      }
      nearby_listings: {
        Args: {
          p_category_id?: string
          p_lat: number
          p_limit?: number
          p_lng: number
          p_max_price?: number
          p_min_price?: number
          p_offset?: number
          p_query?: string
          p_radius_m?: number
          p_sort?: string
          p_trade_mode?: Database["public"]["Enums"]["trade_mode"]
        }
        Returns: {
          approx_lat: number
          approx_lng: number
          area_label: string
          category_id: string
          category_name: string
          created_at: string
          distance_m: number
          harvest_date: string
          id: string
          image_path: string
          price_per_unit: number
          quantity_available: number
          supplier_id: string
          supplier_name: string
          supplier_trust_score: number
          supplier_username: string
          title: string
          total_count: number
          trade_mode: Database["public"]["Enums"]["trade_mode"]
          unit: Database["public"]["Enums"]["listing_unit"]
        }[]
      }
      nearby_outbreak_signals: {
        Args: {
          p_lat: number
          p_lng: number
          p_min_posts?: number
          p_radius_m?: number
        }
        Returns: {
          category_id: string
          category_name: string
          latest_post_id: string
          latest_title: string
          post_count: number
        }[]
      }
      open_thread: { Args: { p_listing_id: string }; Returns: string }
      own_listing_barter_values: {
        Args: { p_listing_ids: string[] }
        Returns: {
          barter_reference_value: number
          id: string
        }[]
      }
      post_system_message: {
        Args: { p_body: string; p_thread_id: string }
        Returns: undefined
      }
      propose_agreement: {
        Args: {
          p_balance_payer_id?: string
          p_delivery_method: Database["public"]["Enums"]["delivery_method"]
          p_note: string
          p_quantity: number
          p_scheduled_at: string
          p_service_fee: number
          p_terms: Json
          p_total_amount: number
          p_transaction_id: string
          p_unit_price: number
        }
        Returns: {
          agreement_id: string
          version: number
        }[]
      }
      recompute_trust_score: { Args: { p_user_id: string }; Returns: undefined }
      record_ai_usage: {
        Args: {
          p_error_code?: string
          p_estimated_cost_idr: number
          p_feature: string
          p_input_tokens: number
          p_latency_ms: number
          p_model: string
          p_ok: boolean
          p_output_tokens: number
          p_user_id?: string
        }
        Returns: undefined
      }
      record_delivery_location: {
        Args: {
          p_accuracy_m?: number
          p_delivery_id: string
          p_lat: number
          p_lng: number
          p_note?: string
        }
        Returns: number
      }
      record_payment_notification: {
        Args: {
          p_gross_amount: number
          p_method: string
          p_order_id: string
          p_provider_transaction_id: string
          p_raw: Json
          p_status: Database["public"]["Enums"]["payment_status"]
        }
        Returns: undefined
      }
      refresh_forum_weekly_hits: { Args: never; Returns: undefined }
      release_escrow: {
        Args: { p_actor_id: string; p_reason: string; p_transaction_id: string }
        Returns: undefined
      }
      revise_agreement: {
        Args: {
          p_agreement_id: string
          p_delivery_method: Database["public"]["Enums"]["delivery_method"]
          p_note?: string
          p_scheduled_at?: string
          p_terms: Json
        }
        Returns: string
      }
      set_private_location: {
        Args: { p_address_detail?: string; p_lat: number; p_lng: number }
        Returns: undefined
      }
      sign_agreement: {
        Args: { p_agreement_id: string; p_ip_hash?: string }
        Returns: Database["public"]["Enums"]["agreement_state"]
      }
      snap_point_to_grid: {
        Args: { p_meters?: number; p_point: unknown }
        Returns: unknown
      }
      start_purchase: {
        Args: { p_listing_id: string; p_quantity: number }
        Returns: {
          thread_id: string
          transaction_id: string
        }[]
      }
      storage_owns_path: { Args: { p_name: string }; Returns: boolean }
      submit_barter_offer: {
        Args: {
          p_arbiter_model: string
          p_balance_amount: number
          p_balance_payer: string
          p_items: Json
          p_listing_id: string
          p_message?: string
          p_offered_value_total: number
          p_recommendation: Json
          p_recommendation_kind: Database["public"]["Enums"]["barter_recommendation_kind"]
          p_requested_quantity: number
          p_requested_value_total: number
          p_service_fee: number
          p_warning_acknowledged: boolean
        }
        Returns: {
          thread_id: string
          transaction_id: string
        }[]
      }
      sync_listing_inventory: {
        Args: { p_listing_id: string }
        Returns: undefined
      }
      toggle_vote: {
        Args: {
          p_target_id: string
          p_target_type: Database["public"]["Enums"]["vote_target"]
        }
        Returns: boolean
      }
      trade_listings: {
        Args: { p_ids: string[] }
        Returns: {
          area_label: string
          category_id: string
          category_name: string
          harvest_date: string
          id: string
          image_path: string
          price_per_unit: number
          quantity_available: number
          quantity_reserved: number
          status: Database["public"]["Enums"]["listing_status"]
          supplier_id: string
          title: string
          trade_mode: Database["public"]["Enums"]["trade_mode"]
          unit: Database["public"]["Enums"]["listing_unit"]
        }[]
      }
      transaction_payer: { Args: { p_transaction_id: string }; Returns: string }
      transaction_transition_allowed: {
        Args: {
          p_from: Database["public"]["Enums"]["transaction_status"]
          p_to: Database["public"]["Enums"]["transaction_status"]
        }
        Returns: boolean
      }
    }
    Enums: {
      agreement_state:
        | "draft"
        | "pending_signatures"
        | "locked"
        | "superseded"
        | "cancelled"
      app_role: "member" | "moderator"
      barter_recommendation_kind:
        | "adjust_quantity"
        | "add_item"
        | "balance_payment"
        | "none"
      barter_verdict:
        | "balanced"
        | "favors_supplier"
        | "favors_buyer"
        | "unbalanced"
      chat_message_kind: "text" | "image" | "system" | "agreement"
      delivery_direction: "supplier_to_buyer" | "buyer_to_supplier"
      delivery_method: "seller_delivery" | "buyer_pickup"
      delivery_status:
        | "awaiting_confirmation"
        | "preparing"
        | "in_transit"
        | "arrived"
        | "received"
      diagnosis_mode: "disease" | "harvest_quality"
      escrow_state: "none" | "awaiting_payment" | "held" | "released"
      forum_post_kind: "tip" | "question"
      forum_post_state:
        | "open"
        | "answered_by_community"
        | "answered_by_ai"
        | "closed"
      harvest_sellability:
        | "layak_jual"
        | "layak_dengan_catatan"
        | "tidak_disarankan"
      ledger_entry_kind:
        | "hold"
        | "release"
        | "fee"
        | "balance_hold"
        | "balance_release"
      listing_status: "draft" | "active" | "paused" | "sold_out" | "archived"
      listing_unit: "kg" | "gram" | "ikat" | "buah" | "butir" | "liter" | "pot"
      notification_kind:
        | "transaction_action"
        | "agreement_signed"
        | "payment_received"
        | "escrow_released"
        | "delivery_update"
        | "new_message"
        | "barter_offer"
        | "forum_reply"
        | "forum_ai_answer"
        | "weather_alert"
        | "badge_earned"
      payment_status: "pending" | "paid" | "failed" | "expired" | "refunded"
      report_status: "open" | "actioned" | "dismissed"
      report_target: "listing" | "forum_post" | "forum_comment" | "user"
      trade_mode: "sell" | "barter" | "both"
      transaction_status:
        | "negotiating"
        | "agreement_pending"
        | "agreement_signed"
        | "awaiting_payment"
        | "paid_in_escrow"
        | "preparing"
        | "in_transit"
        | "arrived"
        | "received"
        | "completed"
        | "cancelled"
      transaction_type: "sale" | "barter"
      trust_component: "honesty" | "quality" | "education"
      trust_event_source:
        | "transaction_completed"
        | "transaction_cancelled"
        | "review_received"
        | "late_delivery"
        | "forum_accepted_answer"
        | "forum_upvote_received"
        | "manual_adjustment"
      vote_target: "post" | "comment"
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
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      agreement_state: [
        "draft",
        "pending_signatures",
        "locked",
        "superseded",
        "cancelled",
      ],
      app_role: ["member", "moderator"],
      barter_recommendation_kind: [
        "adjust_quantity",
        "add_item",
        "balance_payment",
        "none",
      ],
      barter_verdict: [
        "balanced",
        "favors_supplier",
        "favors_buyer",
        "unbalanced",
      ],
      chat_message_kind: ["text", "image", "system", "agreement"],
      delivery_direction: ["supplier_to_buyer", "buyer_to_supplier"],
      delivery_method: ["seller_delivery", "buyer_pickup"],
      delivery_status: [
        "awaiting_confirmation",
        "preparing",
        "in_transit",
        "arrived",
        "received",
      ],
      diagnosis_mode: ["disease", "harvest_quality"],
      escrow_state: ["none", "awaiting_payment", "held", "released"],
      forum_post_kind: ["tip", "question"],
      forum_post_state: [
        "open",
        "answered_by_community",
        "answered_by_ai",
        "closed",
      ],
      harvest_sellability: [
        "layak_jual",
        "layak_dengan_catatan",
        "tidak_disarankan",
      ],
      ledger_entry_kind: [
        "hold",
        "release",
        "fee",
        "balance_hold",
        "balance_release",
      ],
      listing_status: ["draft", "active", "paused", "sold_out", "archived"],
      listing_unit: ["kg", "gram", "ikat", "buah", "butir", "liter", "pot"],
      notification_kind: [
        "transaction_action",
        "agreement_signed",
        "payment_received",
        "escrow_released",
        "delivery_update",
        "new_message",
        "barter_offer",
        "forum_reply",
        "forum_ai_answer",
        "weather_alert",
        "badge_earned",
      ],
      payment_status: ["pending", "paid", "failed", "expired", "refunded"],
      report_status: ["open", "actioned", "dismissed"],
      report_target: ["listing", "forum_post", "forum_comment", "user"],
      trade_mode: ["sell", "barter", "both"],
      transaction_status: [
        "negotiating",
        "agreement_pending",
        "agreement_signed",
        "awaiting_payment",
        "paid_in_escrow",
        "preparing",
        "in_transit",
        "arrived",
        "received",
        "completed",
        "cancelled",
      ],
      transaction_type: ["sale", "barter"],
      trust_component: ["honesty", "quality", "education"],
      trust_event_source: [
        "transaction_completed",
        "transaction_cancelled",
        "review_received",
        "late_delivery",
        "forum_accepted_answer",
        "forum_upvote_received",
        "manual_adjustment",
      ],
      vote_target: ["post", "comment"],
    },
  },
} as const
