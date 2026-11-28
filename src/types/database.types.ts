export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  graphql_public: {
    Tables: {
      [_ in never]: never;
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      graphql: {
        Args: { extensions?: Json; operationName?: string; query?: string; variables?: Json };
        Returns: Json;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
  public: {
    Tables: {
      admin_audit_logs: {
        Row: {
          action: string;
          actor_id: string | null;
          actor_roles: Database["public"]["Enums"]["app_role"][];
          created_at: string;
          id: number;
          metadata: NonNullable<Json>;
          request_id: string | null;
          target_id: string | null;
          target_type: string;
        };
        ComputedFields: never;
        Insert: {
          action: string;
          actor_id?: string | null;
          actor_roles?: Database["public"]["Enums"]["app_role"][];
          created_at?: string;
          id?: never;
          metadata?: NonNullable<Json>;
          request_id?: string | null;
          target_id?: string | null;
          target_type: string;
        };
        Update: {
          action?: string;
          actor_id?: string | null;
          actor_roles?: Database["public"]["Enums"]["app_role"][];
          created_at?: string;
          id?: never;
          metadata?: NonNullable<Json>;
          request_id?: string | null;
          target_id?: string | null;
          target_type?: string;
        };
        Relationships: [
          {
            foreignKeyName: "admin_audit_logs_actor_id_fkey";
            columns: ["actor_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      admin_notes: {
        Row: {
          author_id: string;
          body: string;
          created_at: string;
          id: string;
          target_id: string;
          target_type: string;
        };
        ComputedFields: never;
        Insert: {
          author_id: string;
          body: string;
          created_at?: string;
          id?: string;
          target_id: string;
          target_type: string;
        };
        Update: {
          author_id?: string;
          body?: string;
          created_at?: string;
          id?: string;
          target_id?: string;
          target_type?: string;
        };
        Relationships: [
          {
            foreignKeyName: "admin_notes_author_id_fkey";
            columns: ["author_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      admin_permissions: {
        Row: {
          description: string;
          key: string;
        };
        ComputedFields: never;
        Insert: {
          description: string;
          key: string;
        };
        Update: {
          description?: string;
          key?: string;
        };
        Relationships: [];
      };
      admin_role_permissions: {
        Row: {
          permission_key: string;
          role: Database["public"]["Enums"]["app_role"];
        };
        ComputedFields: never;
        Insert: {
          permission_key: string;
          role: Database["public"]["Enums"]["app_role"];
        };
        Update: {
          permission_key?: string;
          role?: Database["public"]["Enums"]["app_role"];
        };
        Relationships: [
          {
            foreignKeyName: "admin_role_permissions_permission_key_fkey";
            columns: ["permission_key"];
            isOneToOne: false;
            referencedRelation: "admin_permissions";
            referencedColumns: ["key"];
          },
        ];
      };
      announcements: {
        Row: {
          audience: string;
          body: string;
          created_at: string;
          created_by: string;
          ends_at: string | null;
          id: string;
          published_at: string | null;
          starts_at: string;
          title: string;
        };
        ComputedFields: never;
        Insert: {
          audience: string;
          body: string;
          created_at?: string;
          created_by: string;
          ends_at?: string | null;
          id?: string;
          published_at?: string | null;
          starts_at?: string;
          title: string;
        };
        Update: {
          audience?: string;
          body?: string;
          created_at?: string;
          created_by?: string;
          ends_at?: string | null;
          id?: string;
          published_at?: string | null;
          starts_at?: string;
          title?: string;
        };
        Relationships: [
          {
            foreignKeyName: "announcements_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      booking_attachments: {
        Row: {
          booking_id: string;
          created_at: string;
          id: string;
          mime_type: string;
          size_bytes: number;
          storage_path: string;
          uploaded_by: string;
        };
        ComputedFields: never;
        Insert: {
          booking_id: string;
          created_at?: string;
          id?: string;
          mime_type: string;
          size_bytes: number;
          storage_path: string;
          uploaded_by: string;
        };
        Update: {
          booking_id?: string;
          created_at?: string;
          id?: string;
          mime_type?: string;
          size_bytes?: number;
          storage_path?: string;
          uploaded_by?: string;
        };
        Relationships: [
          {
            foreignKeyName: "booking_attachments_booking_id_fkey";
            columns: ["booking_id"];
            isOneToOne: false;
            referencedRelation: "bookings";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "booking_attachments_uploaded_by_fkey";
            columns: ["uploaded_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      booking_messages: {
        Row: {
          body: string;
          booking_id: string;
          created_at: string;
          id: string;
          kind: string;
          sender_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          body: string;
          booking_id: string;
          created_at?: string;
          id?: string;
          kind?: string;
          sender_id?: string | null;
        };
        Update: {
          body?: string;
          booking_id?: string;
          created_at?: string;
          id?: string;
          kind?: string;
          sender_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "booking_messages_booking_id_fkey";
            columns: ["booking_id"];
            isOneToOne: false;
            referencedRelation: "bookings";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "booking_messages_sender_id_fkey";
            columns: ["sender_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      booking_private_details: {
        Row: {
          address_line: string;
          booking_id: string;
          contact_phone: string;
          landmark: string | null;
        };
        ComputedFields: never;
        Insert: {
          address_line: string;
          booking_id: string;
          contact_phone: string;
          landmark?: string | null;
        };
        Update: {
          address_line?: string;
          booking_id?: string;
          contact_phone?: string;
          landmark?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "booking_private_details_booking_id_fkey";
            columns: ["booking_id"];
            isOneToOne: true;
            referencedRelation: "bookings";
            referencedColumns: ["id"];
          },
        ];
      };
      booking_quotes: {
        Row: {
          amount: number;
          booking_id: string;
          created_at: string;
          currency: string;
          id: string;
          notes: string | null;
          provider_id: string;
          responded_at: string | null;
          status: string;
        };
        ComputedFields: never;
        Insert: {
          amount: number;
          booking_id: string;
          created_at?: string;
          currency?: string;
          id?: string;
          notes?: string | null;
          provider_id: string;
          responded_at?: string | null;
          status?: string;
        };
        Update: {
          amount?: number;
          booking_id?: string;
          created_at?: string;
          currency?: string;
          id?: string;
          notes?: string | null;
          provider_id?: string;
          responded_at?: string | null;
          status?: string;
        };
        Relationships: [
          {
            foreignKeyName: "booking_quotes_booking_id_fkey";
            columns: ["booking_id"];
            isOneToOne: false;
            referencedRelation: "bookings";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "booking_quotes_provider_id_fkey";
            columns: ["provider_id"];
            isOneToOne: false;
            referencedRelation: "provider_profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      booking_reschedule_requests: {
        Row: {
          booking_id: string;
          created_at: string;
          id: string;
          previous_slot: unknown;
          proposed_by: Database["public"]["Enums"]["booking_actor"];
          proposed_by_user: string;
          proposed_slot: unknown;
          reason: string;
          responded_at: string | null;
          status: string;
        };
        ComputedFields: never;
        Insert: {
          booking_id: string;
          created_at?: string;
          id?: string;
          previous_slot: unknown;
          proposed_by: Database["public"]["Enums"]["booking_actor"];
          proposed_by_user: string;
          proposed_slot: unknown;
          reason: string;
          responded_at?: string | null;
          status?: string;
        };
        Update: {
          booking_id?: string;
          created_at?: string;
          id?: string;
          previous_slot?: unknown;
          proposed_by?: Database["public"]["Enums"]["booking_actor"];
          proposed_by_user?: string;
          proposed_slot?: unknown;
          reason?: string;
          responded_at?: string | null;
          status?: string;
        };
        Relationships: [
          {
            foreignKeyName: "booking_reschedule_requests_booking_id_fkey";
            columns: ["booking_id"];
            isOneToOne: false;
            referencedRelation: "bookings";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "booking_reschedule_requests_proposed_by_user_fkey";
            columns: ["proposed_by_user"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      booking_status_history: {
        Row: {
          action: string;
          actor_id: string | null;
          actor_type: Database["public"]["Enums"]["booking_actor"];
          booking_id: string;
          created_at: string;
          from_status: Database["public"]["Enums"]["booking_status"] | null;
          id: number;
          metadata: NonNullable<Json>;
          reason: string | null;
          request_id: string | null;
          to_status: Database["public"]["Enums"]["booking_status"];
        };
        ComputedFields: never;
        Insert: {
          action: string;
          actor_id?: string | null;
          actor_type: Database["public"]["Enums"]["booking_actor"];
          booking_id: string;
          created_at?: string;
          from_status?: Database["public"]["Enums"]["booking_status"] | null;
          id?: never;
          metadata?: NonNullable<Json>;
          reason?: string | null;
          request_id?: string | null;
          to_status: Database["public"]["Enums"]["booking_status"];
        };
        Update: {
          action?: string;
          actor_id?: string | null;
          actor_type?: Database["public"]["Enums"]["booking_actor"];
          booking_id?: string;
          created_at?: string;
          from_status?: Database["public"]["Enums"]["booking_status"] | null;
          id?: never;
          metadata?: NonNullable<Json>;
          reason?: string | null;
          request_id?: string | null;
          to_status?: Database["public"]["Enums"]["booking_status"];
        };
        Relationships: [
          {
            foreignKeyName: "booking_status_history_actor_id_fkey";
            columns: ["actor_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "booking_status_history_booking_id_fkey";
            columns: ["booking_id"];
            isOneToOne: false;
            referencedRelation: "bookings";
            referencedColumns: ["id"];
          },
        ];
      };
      booking_transitions: {
        Row: {
          action: string;
          actor: Database["public"]["Enums"]["booking_actor"];
          from_status: Database["public"]["Enums"]["booking_status"];
          requires_reason: boolean;
          to_status: Database["public"]["Enums"]["booking_status"];
        };
        ComputedFields: never;
        Insert: {
          action: string;
          actor: Database["public"]["Enums"]["booking_actor"];
          from_status: Database["public"]["Enums"]["booking_status"];
          requires_reason?: boolean;
          to_status: Database["public"]["Enums"]["booking_status"];
        };
        Update: {
          action?: string;
          actor?: Database["public"]["Enums"]["booking_actor"];
          from_status?: Database["public"]["Enums"]["booking_status"];
          requires_reason?: boolean;
          to_status?: Database["public"]["Enums"]["booking_status"];
        };
        Relationships: [];
      };
      bookings: {
        Row: {
          agreed_quote_id: string | null;
          cancellation_reason: string | null;
          cancelled_by: Database["public"]["Enums"]["booking_actor"] | null;
          category_id: string;
          completed_at: string | null;
          completion_confirmed_by: Database["public"]["Enums"]["booking_actor"] | null;
          created_at: string;
          customer_id: string;
          description: string;
          estimated_quote_id: string | null;
          id: string;
          is_demo: boolean;
          local_level_id: number;
          problem_details: string | null;
          provider_id: string;
          provider_service_id: string;
          reference: string;
          rejection_reason: string | null;
          requested_slot: unknown;
          special_instructions: string | null;
          status: Database["public"]["Enums"]["booking_status"];
          timezone: string;
          updated_at: string;
          version: number;
          ward: number | null;
        };
        ComputedFields: never;
        Insert: {
          agreed_quote_id?: string | null;
          cancellation_reason?: string | null;
          cancelled_by?: Database["public"]["Enums"]["booking_actor"] | null;
          category_id: string;
          completed_at?: string | null;
          completion_confirmed_by?: Database["public"]["Enums"]["booking_actor"] | null;
          created_at?: string;
          customer_id: string;
          description: string;
          estimated_quote_id?: string | null;
          id?: string;
          is_demo?: boolean;
          local_level_id: number;
          problem_details?: string | null;
          provider_id: string;
          provider_service_id: string;
          reference: string;
          rejection_reason?: string | null;
          requested_slot: unknown;
          special_instructions?: string | null;
          status?: Database["public"]["Enums"]["booking_status"];
          timezone?: string;
          updated_at?: string;
          version?: number;
          ward?: number | null;
        };
        Update: {
          agreed_quote_id?: string | null;
          cancellation_reason?: string | null;
          cancelled_by?: Database["public"]["Enums"]["booking_actor"] | null;
          category_id?: string;
          completed_at?: string | null;
          completion_confirmed_by?: Database["public"]["Enums"]["booking_actor"] | null;
          created_at?: string;
          customer_id?: string;
          description?: string;
          estimated_quote_id?: string | null;
          id?: string;
          is_demo?: boolean;
          local_level_id?: number;
          problem_details?: string | null;
          provider_id?: string;
          provider_service_id?: string;
          reference?: string;
          rejection_reason?: string | null;
          requested_slot?: unknown;
          special_instructions?: string | null;
          status?: Database["public"]["Enums"]["booking_status"];
          timezone?: string;
          updated_at?: string;
          version?: number;
          ward?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: "bookings_agreed_quote_fk";
            columns: ["agreed_quote_id"];
            isOneToOne: false;
            referencedRelation: "booking_quotes";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "bookings_category_id_fkey";
            columns: ["category_id"];
            isOneToOne: false;
            referencedRelation: "service_categories";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "bookings_customer_id_fkey";
            columns: ["customer_id"];
            isOneToOne: false;
            referencedRelation: "customer_profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "bookings_estimated_quote_fk";
            columns: ["estimated_quote_id"];
            isOneToOne: false;
            referencedRelation: "booking_quotes";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "bookings_local_level_id_fkey";
            columns: ["local_level_id"];
            isOneToOne: false;
            referencedRelation: "local_levels";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "bookings_provider_id_fkey";
            columns: ["provider_id"];
            isOneToOne: false;
            referencedRelation: "provider_profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "bookings_provider_service_id_fkey";
            columns: ["provider_service_id"];
            isOneToOne: false;
            referencedRelation: "provider_services";
            referencedColumns: ["id"];
          },
        ];
      };
      commission_records: {
        Row: {
          amount: number;
          booking_id: string;
          created_at: string;
          id: string;
          rate: number;
        };
        ComputedFields: never;
        Insert: {
          amount: number;
          booking_id: string;
          created_at?: string;
          id?: string;
          rate: number;
        };
        Update: {
          amount?: number;
          booking_id?: string;
          created_at?: string;
          id?: string;
          rate?: number;
        };
        Relationships: [
          {
            foreignKeyName: "commission_records_booking_id_fkey";
            columns: ["booking_id"];
            isOneToOne: false;
            referencedRelation: "bookings";
            referencedColumns: ["id"];
          },
        ];
      };
      complaint_attachments: {
        Row: {
          complaint_id: string;
          created_at: string;
          id: string;
          mime_type: string;
          size_bytes: number;
          storage_path: string;
          uploaded_by: string;
        };
        ComputedFields: never;
        Insert: {
          complaint_id: string;
          created_at?: string;
          id?: string;
          mime_type: string;
          size_bytes: number;
          storage_path: string;
          uploaded_by: string;
        };
        Update: {
          complaint_id?: string;
          created_at?: string;
          id?: string;
          mime_type?: string;
          size_bytes?: number;
          storage_path?: string;
          uploaded_by?: string;
        };
        Relationships: [
          {
            foreignKeyName: "complaint_attachments_complaint_id_fkey";
            columns: ["complaint_id"];
            isOneToOne: false;
            referencedRelation: "complaints";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "complaint_attachments_uploaded_by_fkey";
            columns: ["uploaded_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      complaint_history: {
        Row: {
          actor_id: string | null;
          complaint_id: string;
          created_at: string;
          field: string;
          id: number;
          new_value: string | null;
          note: string | null;
          old_value: string | null;
          request_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          actor_id?: string | null;
          complaint_id: string;
          created_at?: string;
          field: string;
          id?: never;
          new_value?: string | null;
          note?: string | null;
          old_value?: string | null;
          request_id?: string | null;
        };
        Update: {
          actor_id?: string | null;
          complaint_id?: string;
          created_at?: string;
          field?: string;
          id?: never;
          new_value?: string | null;
          note?: string | null;
          old_value?: string | null;
          request_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "complaint_history_actor_id_fkey";
            columns: ["actor_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "complaint_history_complaint_id_fkey";
            columns: ["complaint_id"];
            isOneToOne: false;
            referencedRelation: "complaints";
            referencedColumns: ["id"];
          },
        ];
      };
      complaint_messages: {
        Row: {
          body: string;
          complaint_id: string;
          created_at: string;
          id: string;
          sender_id: string;
          visibility: string;
        };
        ComputedFields: never;
        Insert: {
          body: string;
          complaint_id: string;
          created_at?: string;
          id?: string;
          sender_id: string;
          visibility?: string;
        };
        Update: {
          body?: string;
          complaint_id?: string;
          created_at?: string;
          id?: string;
          sender_id?: string;
          visibility?: string;
        };
        Relationships: [
          {
            foreignKeyName: "complaint_messages_complaint_id_fkey";
            columns: ["complaint_id"];
            isOneToOne: false;
            referencedRelation: "complaints";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "complaint_messages_sender_id_fkey";
            columns: ["sender_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      complaints: {
        Row: {
          against_user_id: string | null;
          assigned_to: string | null;
          booking_id: string | null;
          category: string;
          created_at: string;
          description: string;
          id: string;
          priority: Database["public"]["Enums"]["complaint_priority"];
          reference: string;
          reporter_id: string;
          resolution_notes: string | null;
          resolved_at: string | null;
          status: Database["public"]["Enums"]["complaint_status"];
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          against_user_id?: string | null;
          assigned_to?: string | null;
          booking_id?: string | null;
          category: string;
          created_at?: string;
          description: string;
          id?: string;
          priority?: Database["public"]["Enums"]["complaint_priority"];
          reference: string;
          reporter_id: string;
          resolution_notes?: string | null;
          resolved_at?: string | null;
          status?: Database["public"]["Enums"]["complaint_status"];
          updated_at?: string;
        };
        Update: {
          against_user_id?: string | null;
          assigned_to?: string | null;
          booking_id?: string | null;
          category?: string;
          created_at?: string;
          description?: string;
          id?: string;
          priority?: Database["public"]["Enums"]["complaint_priority"];
          reference?: string;
          reporter_id?: string;
          resolution_notes?: string | null;
          resolved_at?: string | null;
          status?: Database["public"]["Enums"]["complaint_status"];
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "complaints_against_user_id_fkey";
            columns: ["against_user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "complaints_assigned_to_fkey";
            columns: ["assigned_to"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "complaints_booking_id_fkey";
            columns: ["booking_id"];
            isOneToOne: false;
            referencedRelation: "bookings";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "complaints_reporter_id_fkey";
            columns: ["reporter_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      contact_messages: {
        Row: {
          body: string;
          created_at: string;
          email: string;
          id: string;
          ip_hash: string | null;
          name: string;
          status: string;
          subject: string;
        };
        ComputedFields: never;
        Insert: {
          body: string;
          created_at?: string;
          email: string;
          id?: string;
          ip_hash?: string | null;
          name: string;
          status?: string;
          subject: string;
        };
        Update: {
          body?: string;
          created_at?: string;
          email?: string;
          id?: string;
          ip_hash?: string | null;
          name?: string;
          status?: string;
          subject?: string;
        };
        Relationships: [];
      };
      customer_addresses: {
        Row: {
          created_at: string;
          customer_id: string;
          id: string;
          is_default: boolean;
          label: string;
          landmark: string | null;
          local_level_id: number;
          tole_street: string | null;
          updated_at: string;
          ward: number | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          customer_id: string;
          id?: string;
          is_default?: boolean;
          label?: string;
          landmark?: string | null;
          local_level_id: number;
          tole_street?: string | null;
          updated_at?: string;
          ward?: number | null;
        };
        Update: {
          created_at?: string;
          customer_id?: string;
          id?: string;
          is_default?: boolean;
          label?: string;
          landmark?: string | null;
          local_level_id?: number;
          tole_street?: string | null;
          updated_at?: string;
          ward?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: "customer_addresses_customer_id_fkey";
            columns: ["customer_id"];
            isOneToOne: false;
            referencedRelation: "customer_profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "customer_addresses_local_level_id_fkey";
            columns: ["local_level_id"];
            isOneToOne: false;
            referencedRelation: "local_levels";
            referencedColumns: ["id"];
          },
        ];
      };
      customer_profiles: {
        Row: {
          created_at: string;
          id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "customer_profiles_id_fkey";
            columns: ["id"];
            isOneToOne: true;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      districts: {
        Row: {
          created_at: string;
          id: number;
          name_en: string;
          name_ne: string | null;
          province_id: number;
          slug: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id: number;
          name_en: string;
          name_ne?: string | null;
          province_id: number;
          slug: string;
        };
        Update: {
          created_at?: string;
          id?: number;
          name_en?: string;
          name_ne?: string | null;
          province_id?: number;
          slug?: string;
        };
        Relationships: [
          {
            foreignKeyName: "districts_province_id_fkey";
            columns: ["province_id"];
            isOneToOne: false;
            referencedRelation: "provinces";
            referencedColumns: ["id"];
          },
        ];
      };
      legal_documents: {
        Row: {
          body_md: string;
          created_at: string;
          id: string;
          kind: string;
          published_at: string | null;
          published_by: string | null;
          version: string;
        };
        ComputedFields: never;
        Insert: {
          body_md: string;
          created_at?: string;
          id?: string;
          kind: string;
          published_at?: string | null;
          published_by?: string | null;
          version: string;
        };
        Update: {
          body_md?: string;
          created_at?: string;
          id?: string;
          kind?: string;
          published_at?: string | null;
          published_by?: string | null;
          version?: string;
        };
        Relationships: [
          {
            foreignKeyName: "legal_documents_published_by_fkey";
            columns: ["published_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      local_levels: {
        Row: {
          created_at: string;
          district_id: number;
          id: number;
          is_active: boolean;
          name_en: string;
          name_ne: string | null;
          slug: string;
          type: Database["public"]["Enums"]["local_level_type"];
          updated_at: string;
          ward_count: number | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          district_id: number;
          id?: number;
          is_active?: boolean;
          name_en: string;
          name_ne?: string | null;
          slug: string;
          type: Database["public"]["Enums"]["local_level_type"];
          updated_at?: string;
          ward_count?: number | null;
        };
        Update: {
          created_at?: string;
          district_id?: number;
          id?: number;
          is_active?: boolean;
          name_en?: string;
          name_ne?: string | null;
          slug?: string;
          type?: Database["public"]["Enums"]["local_level_type"];
          updated_at?: string;
          ward_count?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: "local_levels_district_id_fkey";
            columns: ["district_id"];
            isOneToOne: false;
            referencedRelation: "districts";
            referencedColumns: ["id"];
          },
        ];
      };
      location_aliases: {
        Row: {
          alias: string;
          district_id: number | null;
          id: number;
          local_level_id: number | null;
        };
        ComputedFields: never;
        Insert: {
          alias: string;
          district_id?: number | null;
          id?: number;
          local_level_id?: number | null;
        };
        Update: {
          alias?: string;
          district_id?: number | null;
          id?: number;
          local_level_id?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: "location_aliases_district_id_fkey";
            columns: ["district_id"];
            isOneToOne: false;
            referencedRelation: "districts";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "location_aliases_local_level_id_fkey";
            columns: ["local_level_id"];
            isOneToOne: false;
            referencedRelation: "local_levels";
            referencedColumns: ["id"];
          },
        ];
      };
      notification_outbox: {
        Row: {
          attempts: number;
          channel: Database["public"]["Enums"]["notification_channel"];
          created_at: string;
          dedupe_key: string | null;
          id: string;
          last_error: string | null;
          next_attempt_at: string;
          payload: NonNullable<Json>;
          provider_message_id: string | null;
          sent_at: string | null;
          status: Database["public"]["Enums"]["outbox_status"];
          template: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          attempts?: number;
          channel: Database["public"]["Enums"]["notification_channel"];
          created_at?: string;
          dedupe_key?: string | null;
          id?: string;
          last_error?: string | null;
          next_attempt_at?: string;
          payload?: NonNullable<Json>;
          provider_message_id?: string | null;
          sent_at?: string | null;
          status?: Database["public"]["Enums"]["outbox_status"];
          template: string;
          user_id: string;
        };
        Update: {
          attempts?: number;
          channel?: Database["public"]["Enums"]["notification_channel"];
          created_at?: string;
          dedupe_key?: string | null;
          id?: string;
          last_error?: string | null;
          next_attempt_at?: string;
          payload?: NonNullable<Json>;
          provider_message_id?: string | null;
          sent_at?: string | null;
          status?: Database["public"]["Enums"]["outbox_status"];
          template?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "notification_outbox_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      notification_preferences: {
        Row: {
          channel: Database["public"]["Enums"]["notification_channel"];
          enabled: boolean;
          type: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          channel: Database["public"]["Enums"]["notification_channel"];
          enabled: boolean;
          type: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          channel?: Database["public"]["Enums"]["notification_channel"];
          enabled?: boolean;
          type?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "notification_preferences_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      notifications: {
        Row: {
          body: string | null;
          created_at: string;
          data: NonNullable<Json>;
          id: string;
          link_path: string | null;
          read_at: string | null;
          title: string;
          type: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          body?: string | null;
          created_at?: string;
          data?: NonNullable<Json>;
          id?: string;
          link_path?: string | null;
          read_at?: string | null;
          title: string;
          type: string;
          user_id: string;
        };
        Update: {
          body?: string | null;
          created_at?: string;
          data?: NonNullable<Json>;
          id?: string;
          link_path?: string | null;
          read_at?: string | null;
          title?: string;
          type?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "notifications_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      payment_status_history: {
        Row: {
          actor_id: string | null;
          created_at: string;
          id: number;
          new_status: Database["public"]["Enums"]["payment_status"];
          payment_id: string;
          previous_status: Database["public"]["Enums"]["payment_status"] | null;
          reason: string | null;
          request_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          actor_id?: string | null;
          created_at?: string;
          id?: never;
          new_status: Database["public"]["Enums"]["payment_status"];
          payment_id: string;
          previous_status?: Database["public"]["Enums"]["payment_status"] | null;
          reason?: string | null;
          request_id?: string | null;
        };
        Update: {
          actor_id?: string | null;
          created_at?: string;
          id?: never;
          new_status?: Database["public"]["Enums"]["payment_status"];
          payment_id?: string;
          previous_status?: Database["public"]["Enums"]["payment_status"] | null;
          reason?: string | null;
          request_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "payment_status_history_actor_id_fkey";
            columns: ["actor_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "payment_status_history_payment_id_fkey";
            columns: ["payment_id"];
            isOneToOne: false;
            referencedRelation: "payments";
            referencedColumns: ["id"];
          },
        ];
      };
      payments: {
        Row: {
          amount: number;
          booking_id: string | null;
          created_at: string;
          currency: string;
          gateway: string | null;
          gateway_reference: string | null;
          gateway_verified_at: string | null;
          id: string;
          method: string;
          notes: string | null;
          payer_id: string | null;
          recorded_by: string | null;
          source: string;
          status: Database["public"]["Enums"]["payment_status"];
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          amount: number;
          booking_id?: string | null;
          created_at?: string;
          currency?: string;
          gateway?: string | null;
          gateway_reference?: string | null;
          gateway_verified_at?: string | null;
          id?: string;
          method: string;
          notes?: string | null;
          payer_id?: string | null;
          recorded_by?: string | null;
          source: string;
          status?: Database["public"]["Enums"]["payment_status"];
          updated_at?: string;
        };
        Update: {
          amount?: number;
          booking_id?: string | null;
          created_at?: string;
          currency?: string;
          gateway?: string | null;
          gateway_reference?: string | null;
          gateway_verified_at?: string | null;
          id?: string;
          method?: string;
          notes?: string | null;
          payer_id?: string | null;
          recorded_by?: string | null;
          source?: string;
          status?: Database["public"]["Enums"]["payment_status"];
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "payments_booking_id_fkey";
            columns: ["booking_id"];
            isOneToOne: false;
            referencedRelation: "bookings";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "payments_payer_id_fkey";
            columns: ["payer_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "payments_recorded_by_fkey";
            columns: ["recorded_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      platform_settings: {
        Row: {
          is_public: boolean;
          key: string;
          updated_at: string;
          updated_by: string | null;
          value: NonNullable<Json>;
        };
        ComputedFields: never;
        Insert: {
          is_public?: boolean;
          key: string;
          updated_at?: string;
          updated_by?: string | null;
          value: NonNullable<Json>;
        };
        Update: {
          is_public?: boolean;
          key?: string;
          updated_at?: string;
          updated_by?: string | null;
          value?: NonNullable<Json>;
        };
        Relationships: [
          {
            foreignKeyName: "platform_settings_updated_by_fkey";
            columns: ["updated_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      profiles: {
        Row: {
          avatar_path: string | null;
          created_at: string;
          deletion_requested_at: string | null;
          display_name: string | null;
          email: string;
          full_name: string;
          id: string;
          is_demo: boolean;
          local_level_id: number | null;
          phone: string | null;
          preferred_locale: string;
          status: Database["public"]["Enums"]["account_status"];
          status_changed_at: string | null;
          status_reason: string | null;
          terms_accepted_at: string | null;
          terms_version: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          avatar_path?: string | null;
          created_at?: string;
          deletion_requested_at?: string | null;
          display_name?: string | null;
          email: string;
          full_name: string;
          id: string;
          is_demo?: boolean;
          local_level_id?: number | null;
          phone?: string | null;
          preferred_locale?: string;
          status?: Database["public"]["Enums"]["account_status"];
          status_changed_at?: string | null;
          status_reason?: string | null;
          terms_accepted_at?: string | null;
          terms_version?: string | null;
          updated_at?: string;
        };
        Update: {
          avatar_path?: string | null;
          created_at?: string;
          deletion_requested_at?: string | null;
          display_name?: string | null;
          email?: string;
          full_name?: string;
          id?: string;
          is_demo?: boolean;
          local_level_id?: number | null;
          phone?: string | null;
          preferred_locale?: string;
          status?: Database["public"]["Enums"]["account_status"];
          status_changed_at?: string | null;
          status_reason?: string | null;
          terms_accepted_at?: string | null;
          terms_version?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "profiles_local_level_id_fkey";
            columns: ["local_level_id"];
            isOneToOne: false;
            referencedRelation: "local_levels";
            referencedColumns: ["id"];
          },
        ];
      };
      promotional_campaigns: {
        Row: {
          body: string | null;
          created_at: string;
          created_by: string;
          ends_at: string;
          id: string;
          image_path: string | null;
          is_active: boolean;
          kind: string;
          link_path: string | null;
          name: string;
          provider_id: string | null;
          starts_at: string;
          title: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          body?: string | null;
          created_at?: string;
          created_by: string;
          ends_at: string;
          id?: string;
          image_path?: string | null;
          is_active?: boolean;
          kind: string;
          link_path?: string | null;
          name: string;
          provider_id?: string | null;
          starts_at: string;
          title?: string | null;
          updated_at?: string;
        };
        Update: {
          body?: string | null;
          created_at?: string;
          created_by?: string;
          ends_at?: string;
          id?: string;
          image_path?: string | null;
          is_active?: boolean;
          kind?: string;
          link_path?: string | null;
          name?: string;
          provider_id?: string | null;
          starts_at?: string;
          title?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "promotional_campaigns_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "promotional_campaigns_provider_id_fkey";
            columns: ["provider_id"];
            isOneToOne: false;
            referencedRelation: "provider_profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      provider_availability: {
        Row: {
          created_at: string;
          day_of_week: number;
          end_time: string;
          id: string;
          provider_id: string;
          start_time: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          day_of_week: number;
          end_time: string;
          id?: string;
          provider_id: string;
          start_time: string;
        };
        Update: {
          created_at?: string;
          day_of_week?: number;
          end_time?: string;
          id?: string;
          provider_id?: string;
          start_time?: string;
        };
        Relationships: [
          {
            foreignKeyName: "provider_availability_provider_id_fkey";
            columns: ["provider_id"];
            isOneToOne: false;
            referencedRelation: "provider_profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      provider_credentials: {
        Row: {
          credential_type: Database["public"]["Enums"]["credential_type"];
          expires_at: string | null;
          id: string;
          label: string;
          provider_id: string;
          revoked_at: string | null;
          revoked_reason: string | null;
          verification_application_id: string;
          verified_at: string;
        };
        ComputedFields: never;
        Insert: {
          credential_type: Database["public"]["Enums"]["credential_type"];
          expires_at?: string | null;
          id?: string;
          label: string;
          provider_id: string;
          revoked_at?: string | null;
          revoked_reason?: string | null;
          verification_application_id: string;
          verified_at?: string;
        };
        Update: {
          credential_type?: Database["public"]["Enums"]["credential_type"];
          expires_at?: string | null;
          id?: string;
          label?: string;
          provider_id?: string;
          revoked_at?: string | null;
          revoked_reason?: string | null;
          verification_application_id?: string;
          verified_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "provider_credentials_provider_id_fkey";
            columns: ["provider_id"];
            isOneToOne: false;
            referencedRelation: "provider_profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "provider_credentials_verification_application_id_fkey";
            columns: ["verification_application_id"];
            isOneToOne: false;
            referencedRelation: "verification_applications";
            referencedColumns: ["id"];
          },
        ];
      };
      provider_experience: {
        Row: {
          created_at: string;
          description: string | null;
          end_year: number | null;
          id: string;
          organisation: string | null;
          provider_id: string;
          start_year: number | null;
          title: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          description?: string | null;
          end_year?: number | null;
          id?: string;
          organisation?: string | null;
          provider_id: string;
          start_year?: number | null;
          title: string;
        };
        Update: {
          created_at?: string;
          description?: string | null;
          end_year?: number | null;
          id?: string;
          organisation?: string | null;
          provider_id?: string;
          start_year?: number | null;
          title?: string;
        };
        Relationships: [
          {
            foreignKeyName: "provider_experience_provider_id_fkey";
            columns: ["provider_id"];
            isOneToOne: false;
            referencedRelation: "provider_profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      provider_profiles: {
        Row: {
          accepting_bookings: boolean;
          approved_at: string | null;
          base_local_level_id: number | null;
          bio: string | null;
          business_name: string | null;
          contact_preferences: NonNullable<Json>;
          created_at: string;
          headline: string | null;
          id: string;
          is_demo: boolean;
          is_featured: boolean;
          languages: string[];
          onboarding_step: number;
          photo_path: string | null;
          primary_category_id: string | null;
          public_name: string;
          rating_avg: number | null;
          rating_count: number;
          search_tsv: unknown;
          slug: string | null;
          status: Database["public"]["Enums"]["provider_status"];
          updated_at: string;
          years_experience: number | null;
        };
        ComputedFields: never;
        Insert: {
          accepting_bookings?: boolean;
          approved_at?: string | null;
          base_local_level_id?: number | null;
          bio?: string | null;
          business_name?: string | null;
          contact_preferences?: NonNullable<Json>;
          created_at?: string;
          headline?: string | null;
          id: string;
          is_demo?: boolean;
          is_featured?: boolean;
          languages?: string[];
          onboarding_step?: number;
          photo_path?: string | null;
          primary_category_id?: string | null;
          public_name: string;
          rating_avg?: number | null;
          rating_count?: number;
          search_tsv?: never;
          slug?: string | null;
          status?: Database["public"]["Enums"]["provider_status"];
          updated_at?: string;
          years_experience?: number | null;
        };
        Update: {
          accepting_bookings?: boolean;
          approved_at?: string | null;
          base_local_level_id?: number | null;
          bio?: string | null;
          business_name?: string | null;
          contact_preferences?: NonNullable<Json>;
          created_at?: string;
          headline?: string | null;
          id?: string;
          is_demo?: boolean;
          is_featured?: boolean;
          languages?: string[];
          onboarding_step?: number;
          photo_path?: string | null;
          primary_category_id?: string | null;
          public_name?: string;
          rating_avg?: number | null;
          rating_count?: number;
          search_tsv?: never;
          slug?: string | null;
          status?: Database["public"]["Enums"]["provider_status"];
          updated_at?: string;
          years_experience?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: "provider_profiles_base_local_level_id_fkey";
            columns: ["base_local_level_id"];
            isOneToOne: false;
            referencedRelation: "local_levels";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "provider_profiles_id_fkey";
            columns: ["id"];
            isOneToOne: true;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "provider_profiles_primary_category_id_fkey";
            columns: ["primary_category_id"];
            isOneToOne: false;
            referencedRelation: "service_categories";
            referencedColumns: ["id"];
          },
        ];
      };
      provider_service_areas: {
        Row: {
          created_at: string;
          local_level_id: number;
          provider_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          local_level_id: number;
          provider_id: string;
        };
        Update: {
          created_at?: string;
          local_level_id?: number;
          provider_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "provider_service_areas_local_level_id_fkey";
            columns: ["local_level_id"];
            isOneToOne: false;
            referencedRelation: "local_levels";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "provider_service_areas_provider_id_fkey";
            columns: ["provider_id"];
            isOneToOne: false;
            referencedRelation: "provider_profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      provider_services: {
        Row: {
          category_id: string;
          created_at: string;
          currency: string;
          deleted_at: string | null;
          description: string | null;
          id: string;
          is_active: boolean;
          is_demo: boolean;
          moderation_reason: string | null;
          moderation_status: Database["public"]["Enums"]["moderation_status"];
          price_amount: number | null;
          price_unit: string | null;
          pricing_type: Database["public"]["Enums"]["pricing_type"];
          provider_id: string;
          title: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          category_id: string;
          created_at?: string;
          currency?: string;
          deleted_at?: string | null;
          description?: string | null;
          id?: string;
          is_active?: boolean;
          is_demo?: boolean;
          moderation_reason?: string | null;
          moderation_status?: Database["public"]["Enums"]["moderation_status"];
          price_amount?: number | null;
          price_unit?: string | null;
          pricing_type: Database["public"]["Enums"]["pricing_type"];
          provider_id: string;
          title: string;
          updated_at?: string;
        };
        Update: {
          category_id?: string;
          created_at?: string;
          currency?: string;
          deleted_at?: string | null;
          description?: string | null;
          id?: string;
          is_active?: boolean;
          is_demo?: boolean;
          moderation_reason?: string | null;
          moderation_status?: Database["public"]["Enums"]["moderation_status"];
          price_amount?: number | null;
          price_unit?: string | null;
          pricing_type?: Database["public"]["Enums"]["pricing_type"];
          provider_id?: string;
          title?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "provider_services_category_id_fkey";
            columns: ["category_id"];
            isOneToOne: false;
            referencedRelation: "service_categories";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "provider_services_provider_id_fkey";
            columns: ["provider_id"];
            isOneToOne: false;
            referencedRelation: "provider_profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      provider_subscriptions: {
        Row: {
          created_at: string;
          ends_at: string | null;
          id: string;
          plan: string;
          provider_id: string;
          starts_at: string;
          status: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          ends_at?: string | null;
          id?: string;
          plan: string;
          provider_id: string;
          starts_at: string;
          status: string;
        };
        Update: {
          created_at?: string;
          ends_at?: string | null;
          id?: string;
          plan?: string;
          provider_id?: string;
          starts_at?: string;
          status?: string;
        };
        Relationships: [
          {
            foreignKeyName: "provider_subscriptions_provider_id_fkey";
            columns: ["provider_id"];
            isOneToOne: false;
            referencedRelation: "provider_profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      provider_unavailable_periods: {
        Row: {
          created_at: string;
          id: string;
          note: string | null;
          period: unknown;
          provider_id: string;
          reason_type: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          note?: string | null;
          period: unknown;
          provider_id: string;
          reason_type: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          note?: string | null;
          period?: unknown;
          provider_id?: string;
          reason_type?: string;
        };
        Relationships: [
          {
            foreignKeyName: "provider_unavailable_periods_provider_id_fkey";
            columns: ["provider_id"];
            isOneToOne: false;
            referencedRelation: "provider_profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      provinces: {
        Row: {
          created_at: string;
          id: number;
          name_en: string;
          name_ne: string | null;
          slug: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id: number;
          name_en: string;
          name_ne?: string | null;
          slug: string;
        };
        Update: {
          created_at?: string;
          id?: number;
          name_en?: string;
          name_ne?: string | null;
          slug?: string;
        };
        Relationships: [];
      };
      refunds: {
        Row: {
          amount: number;
          created_at: string;
          gateway_reference: string | null;
          id: string;
          payment_id: string;
          reason: string;
          recorded_by: string;
          status: Database["public"]["Enums"]["payment_status"];
        };
        ComputedFields: never;
        Insert: {
          amount: number;
          created_at?: string;
          gateway_reference?: string | null;
          id?: string;
          payment_id: string;
          reason: string;
          recorded_by: string;
          status?: Database["public"]["Enums"]["payment_status"];
        };
        Update: {
          amount?: number;
          created_at?: string;
          gateway_reference?: string | null;
          id?: string;
          payment_id?: string;
          reason?: string;
          recorded_by?: string;
          status?: Database["public"]["Enums"]["payment_status"];
        };
        Relationships: [
          {
            foreignKeyName: "refunds_payment_id_fkey";
            columns: ["payment_id"];
            isOneToOne: false;
            referencedRelation: "payments";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "refunds_recorded_by_fkey";
            columns: ["recorded_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      review_media: {
        Row: {
          created_at: string;
          id: string;
          moderation_status: Database["public"]["Enums"]["moderation_status"];
          review_id: string;
          storage_path: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          moderation_status?: Database["public"]["Enums"]["moderation_status"];
          review_id: string;
          storage_path: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          moderation_status?: Database["public"]["Enums"]["moderation_status"];
          review_id?: string;
          storage_path?: string;
        };
        Relationships: [
          {
            foreignKeyName: "review_media_review_id_fkey";
            columns: ["review_id"];
            isOneToOne: false;
            referencedRelation: "reviews";
            referencedColumns: ["id"];
          },
        ];
      };
      review_moderation_history: {
        Row: {
          actor_id: string;
          created_at: string;
          id: number;
          new_status: Database["public"]["Enums"]["moderation_status"];
          previous_status: Database["public"]["Enums"]["moderation_status"];
          reason: string;
          request_id: string | null;
          review_id: string;
        };
        ComputedFields: never;
        Insert: {
          actor_id: string;
          created_at?: string;
          id?: never;
          new_status: Database["public"]["Enums"]["moderation_status"];
          previous_status: Database["public"]["Enums"]["moderation_status"];
          reason: string;
          request_id?: string | null;
          review_id: string;
        };
        Update: {
          actor_id?: string;
          created_at?: string;
          id?: never;
          new_status?: Database["public"]["Enums"]["moderation_status"];
          previous_status?: Database["public"]["Enums"]["moderation_status"];
          reason?: string;
          request_id?: string | null;
          review_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "review_moderation_history_actor_id_fkey";
            columns: ["actor_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "review_moderation_history_review_id_fkey";
            columns: ["review_id"];
            isOneToOne: false;
            referencedRelation: "reviews";
            referencedColumns: ["id"];
          },
        ];
      };
      review_reports: {
        Row: {
          created_at: string;
          details: string | null;
          id: string;
          reason_code: string;
          reporter_id: string;
          review_id: string;
          status: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          details?: string | null;
          id?: string;
          reason_code: string;
          reporter_id: string;
          review_id: string;
          status?: string;
        };
        Update: {
          created_at?: string;
          details?: string | null;
          id?: string;
          reason_code?: string;
          reporter_id?: string;
          review_id?: string;
          status?: string;
        };
        Relationships: [
          {
            foreignKeyName: "review_reports_reporter_id_fkey";
            columns: ["reporter_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "review_reports_review_id_fkey";
            columns: ["review_id"];
            isOneToOne: false;
            referencedRelation: "reviews";
            referencedColumns: ["id"];
          },
        ];
      };
      reviews: {
        Row: {
          body: string;
          booking_id: string;
          created_at: string;
          customer_id: string;
          id: string;
          is_demo: boolean;
          moderation_status: Database["public"]["Enums"]["moderation_status"];
          provider_id: string;
          provider_replied_at: string | null;
          provider_reply: string | null;
          rating: number;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          body: string;
          booking_id: string;
          created_at?: string;
          customer_id: string;
          id?: string;
          is_demo?: boolean;
          moderation_status?: Database["public"]["Enums"]["moderation_status"];
          provider_id: string;
          provider_replied_at?: string | null;
          provider_reply?: string | null;
          rating: number;
          updated_at?: string;
        };
        Update: {
          body?: string;
          booking_id?: string;
          created_at?: string;
          customer_id?: string;
          id?: string;
          is_demo?: boolean;
          moderation_status?: Database["public"]["Enums"]["moderation_status"];
          provider_id?: string;
          provider_replied_at?: string | null;
          provider_reply?: string | null;
          rating?: number;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "reviews_booking_id_fkey";
            columns: ["booking_id"];
            isOneToOne: true;
            referencedRelation: "bookings";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "reviews_customer_id_fkey";
            columns: ["customer_id"];
            isOneToOne: false;
            referencedRelation: "customer_profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "reviews_provider_id_fkey";
            columns: ["provider_id"];
            isOneToOne: false;
            referencedRelation: "provider_profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      role_change_history: {
        Row: {
          action: string;
          actor_id: string | null;
          created_at: string;
          id: number;
          reason: string;
          request_id: string | null;
          role: Database["public"]["Enums"]["app_role"];
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          action: string;
          actor_id?: string | null;
          created_at?: string;
          id?: never;
          reason: string;
          request_id?: string | null;
          role: Database["public"]["Enums"]["app_role"];
          user_id: string;
        };
        Update: {
          action?: string;
          actor_id?: string | null;
          created_at?: string;
          id?: never;
          reason?: string;
          request_id?: string | null;
          role?: Database["public"]["Enums"]["app_role"];
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "role_change_history_actor_id_fkey";
            columns: ["actor_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "role_change_history_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      service_categories: {
        Row: {
          created_at: string;
          deleted_at: string | null;
          description: string | null;
          icon: string | null;
          id: string;
          image_path: string | null;
          is_active: boolean;
          name_en: string;
          name_ne: string | null;
          parent_id: string | null;
          slug: string;
          sort_order: number;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          deleted_at?: string | null;
          description?: string | null;
          icon?: string | null;
          id?: string;
          image_path?: string | null;
          is_active?: boolean;
          name_en: string;
          name_ne?: string | null;
          parent_id?: string | null;
          slug: string;
          sort_order?: number;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          deleted_at?: string | null;
          description?: string | null;
          icon?: string | null;
          id?: string;
          image_path?: string | null;
          is_active?: boolean;
          name_en?: string;
          name_ne?: string | null;
          parent_id?: string | null;
          slug?: string;
          sort_order?: number;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "service_categories_parent_id_fkey";
            columns: ["parent_id"];
            isOneToOne: false;
            referencedRelation: "service_categories";
            referencedColumns: ["id"];
          },
        ];
      };
      service_media: {
        Row: {
          caption: string | null;
          created_at: string;
          id: string;
          moderation_status: Database["public"]["Enums"]["moderation_status"];
          provider_id: string;
          provider_service_id: string | null;
          sort_order: number;
          storage_path: string;
        };
        ComputedFields: never;
        Insert: {
          caption?: string | null;
          created_at?: string;
          id?: string;
          moderation_status?: Database["public"]["Enums"]["moderation_status"];
          provider_id: string;
          provider_service_id?: string | null;
          sort_order?: number;
          storage_path: string;
        };
        Update: {
          caption?: string | null;
          created_at?: string;
          id?: string;
          moderation_status?: Database["public"]["Enums"]["moderation_status"];
          provider_id?: string;
          provider_service_id?: string | null;
          sort_order?: number;
          storage_path?: string;
        };
        Relationships: [
          {
            foreignKeyName: "service_media_provider_id_fkey";
            columns: ["provider_id"];
            isOneToOne: false;
            referencedRelation: "provider_profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "service_media_provider_service_id_fkey";
            columns: ["provider_service_id"];
            isOneToOne: false;
            referencedRelation: "provider_services";
            referencedColumns: ["id"];
          },
        ];
      };
      staff_invitations: {
        Row: {
          accepted_at: string | null;
          accepted_by: string | null;
          created_at: string;
          email: string;
          expires_at: string;
          id: string;
          invited_by: string;
          revoked_at: string | null;
          role: Database["public"]["Enums"]["app_role"];
          token_hash: string;
        };
        ComputedFields: never;
        Insert: {
          accepted_at?: string | null;
          accepted_by?: string | null;
          created_at?: string;
          email: string;
          expires_at: string;
          id?: string;
          invited_by: string;
          revoked_at?: string | null;
          role: Database["public"]["Enums"]["app_role"];
          token_hash: string;
        };
        Update: {
          accepted_at?: string | null;
          accepted_by?: string | null;
          created_at?: string;
          email?: string;
          expires_at?: string;
          id?: string;
          invited_by?: string;
          revoked_at?: string | null;
          role?: Database["public"]["Enums"]["app_role"];
          token_hash?: string;
        };
        Relationships: [
          {
            foreignKeyName: "staff_invitations_accepted_by_fkey";
            columns: ["accepted_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "staff_invitations_invited_by_fkey";
            columns: ["invited_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      user_roles: {
        Row: {
          granted_at: string;
          granted_by: string | null;
          role: Database["public"]["Enums"]["app_role"];
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          granted_at?: string;
          granted_by?: string | null;
          role: Database["public"]["Enums"]["app_role"];
          user_id: string;
        };
        Update: {
          granted_at?: string;
          granted_by?: string | null;
          role?: Database["public"]["Enums"]["app_role"];
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "user_roles_granted_by_fkey";
            columns: ["granted_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "user_roles_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      verification_applications: {
        Row: {
          address_local_level_id: number | null;
          address_tole: string | null;
          address_ward: number | null;
          created_at: string;
          decided_at: string | null;
          decided_by: string | null;
          decision_reason: string | null;
          expires_at: string | null;
          id: string;
          id_document_type: string | null;
          id_number_last4: string | null;
          info_request_message: string | null;
          provider_id: string;
          provider_response: string | null;
          qualifications_summary: string | null;
          references_summary: string | null;
          reviewer_id: string | null;
          status: Database["public"]["Enums"]["verification_status"];
          submitted_at: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          address_local_level_id?: number | null;
          address_tole?: string | null;
          address_ward?: number | null;
          created_at?: string;
          decided_at?: string | null;
          decided_by?: string | null;
          decision_reason?: string | null;
          expires_at?: string | null;
          id?: string;
          id_document_type?: string | null;
          id_number_last4?: string | null;
          info_request_message?: string | null;
          provider_id: string;
          provider_response?: string | null;
          qualifications_summary?: string | null;
          references_summary?: string | null;
          reviewer_id?: string | null;
          status?: Database["public"]["Enums"]["verification_status"];
          submitted_at?: string | null;
          updated_at?: string;
        };
        Update: {
          address_local_level_id?: number | null;
          address_tole?: string | null;
          address_ward?: number | null;
          created_at?: string;
          decided_at?: string | null;
          decided_by?: string | null;
          decision_reason?: string | null;
          expires_at?: string | null;
          id?: string;
          id_document_type?: string | null;
          id_number_last4?: string | null;
          info_request_message?: string | null;
          provider_id?: string;
          provider_response?: string | null;
          qualifications_summary?: string | null;
          references_summary?: string | null;
          reviewer_id?: string | null;
          status?: Database["public"]["Enums"]["verification_status"];
          submitted_at?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "verification_applications_address_local_level_id_fkey";
            columns: ["address_local_level_id"];
            isOneToOne: false;
            referencedRelation: "local_levels";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "verification_applications_decided_by_fkey";
            columns: ["decided_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "verification_applications_provider_id_fkey";
            columns: ["provider_id"];
            isOneToOne: false;
            referencedRelation: "provider_profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "verification_applications_reviewer_id_fkey";
            columns: ["reviewer_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      verification_credential_reviews: {
        Row: {
          application_id: string;
          credential_type: Database["public"]["Enums"]["credential_type"];
          document_id: string | null;
          id: string;
          notes: string | null;
          public_label: string | null;
          result: Database["public"]["Enums"]["credential_review_result"];
          reviewed_at: string;
          reviewed_by: string;
        };
        ComputedFields: never;
        Insert: {
          application_id: string;
          credential_type: Database["public"]["Enums"]["credential_type"];
          document_id?: string | null;
          id?: string;
          notes?: string | null;
          public_label?: string | null;
          result: Database["public"]["Enums"]["credential_review_result"];
          reviewed_at?: string;
          reviewed_by: string;
        };
        Update: {
          application_id?: string;
          credential_type?: Database["public"]["Enums"]["credential_type"];
          document_id?: string | null;
          id?: string;
          notes?: string | null;
          public_label?: string | null;
          result?: Database["public"]["Enums"]["credential_review_result"];
          reviewed_at?: string;
          reviewed_by?: string;
        };
        Relationships: [
          {
            foreignKeyName: "verification_credential_reviews_application_id_fkey";
            columns: ["application_id"];
            isOneToOne: false;
            referencedRelation: "verification_applications";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "verification_credential_reviews_document_id_fkey";
            columns: ["document_id"];
            isOneToOne: false;
            referencedRelation: "verification_documents";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "verification_credential_reviews_reviewed_by_fkey";
            columns: ["reviewed_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      verification_documents: {
        Row: {
          application_id: string;
          credential_type: Database["public"]["Enums"]["credential_type"];
          id: string;
          mime_type: string;
          original_filename: string | null;
          provider_id: string;
          purged_at: string | null;
          sha256: string;
          size_bytes: number;
          storage_path: string;
          uploaded_at: string;
        };
        ComputedFields: never;
        Insert: {
          application_id: string;
          credential_type: Database["public"]["Enums"]["credential_type"];
          id?: string;
          mime_type: string;
          original_filename?: string | null;
          provider_id: string;
          purged_at?: string | null;
          sha256: string;
          size_bytes: number;
          storage_path: string;
          uploaded_at?: string;
        };
        Update: {
          application_id?: string;
          credential_type?: Database["public"]["Enums"]["credential_type"];
          id?: string;
          mime_type?: string;
          original_filename?: string | null;
          provider_id?: string;
          purged_at?: string | null;
          sha256?: string;
          size_bytes?: number;
          storage_path?: string;
          uploaded_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "verification_documents_application_id_fkey";
            columns: ["application_id"];
            isOneToOne: false;
            referencedRelation: "verification_applications";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "verification_documents_provider_id_fkey";
            columns: ["provider_id"];
            isOneToOne: false;
            referencedRelation: "provider_profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      verification_status_history: {
        Row: {
          actor_id: string | null;
          application_id: string;
          created_at: string;
          id: number;
          new_status: Database["public"]["Enums"]["verification_status"];
          previous_status: Database["public"]["Enums"]["verification_status"] | null;
          provider_id: string;
          reason: string | null;
          request_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          actor_id?: string | null;
          application_id: string;
          created_at?: string;
          id?: never;
          new_status: Database["public"]["Enums"]["verification_status"];
          previous_status?: Database["public"]["Enums"]["verification_status"] | null;
          provider_id: string;
          reason?: string | null;
          request_id?: string | null;
        };
        Update: {
          actor_id?: string | null;
          application_id?: string;
          created_at?: string;
          id?: never;
          new_status?: Database["public"]["Enums"]["verification_status"];
          previous_status?: Database["public"]["Enums"]["verification_status"] | null;
          provider_id?: string;
          reason?: string | null;
          request_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "verification_status_history_actor_id_fkey";
            columns: ["actor_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "verification_status_history_application_id_fkey";
            columns: ["application_id"];
            isOneToOne: false;
            referencedRelation: "verification_applications";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "verification_status_history_provider_id_fkey";
            columns: ["provider_id"];
            isOneToOne: false;
            referencedRelation: "provider_profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      wards: {
        Row: {
          id: number;
          local_level_id: number;
          number: number;
        };
        ComputedFields: never;
        Insert: {
          id?: number;
          local_level_id: number;
          number: number;
        };
        Update: {
          id?: number;
          local_level_id?: number;
          number?: number;
        };
        Relationships: [
          {
            foreignKeyName: "wards_local_level_id_fkey";
            columns: ["local_level_id"];
            isOneToOne: false;
            referencedRelation: "local_levels";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      admin_decide_verification: {
        Args: {
          p_application_id: string;
          p_credentials: Json;
          p_decision: string;
          p_reason: string;
          p_request_id?: string;
        };
        Returns: undefined;
      };
      admin_request_verification_information: {
        Args: { p_application_id: string; p_message: string; p_request_id?: string };
        Returns: undefined;
      };
      admin_set_account_status: {
        Args: {
          p_reason: string;
          p_request_id?: string;
          p_status: Database["public"]["Enums"]["account_status"];
          p_user_id: string;
        };
        Returns: undefined;
      };
      admin_set_role: {
        Args: {
          p_grant: boolean;
          p_reason: string;
          p_request_id?: string;
          p_role: Database["public"]["Enums"]["app_role"];
          p_user_id: string;
        };
        Returns: undefined;
      };
      admin_start_verification_review: {
        Args: { p_application_id: string; p_request_id?: string };
        Returns: undefined;
      };
      admin_update_setting: {
        Args: { p_key: string; p_reason: string; p_request_id?: string; p_value: Json };
        Returns: undefined;
      };
      booking_transition: {
        Args: {
          p_action: string;
          p_booking_id: string;
          p_expected_version?: number;
          p_payload?: Json;
          p_reason?: string;
          p_request_id?: string;
        };
        Returns: Database["public"]["Enums"]["booking_status"];
      };
      bootstrap_super_admin: {
        Args: { p_request_id?: string; p_user_id: string };
        Returns: undefined;
      };
      create_booking_request: {
        Args: {
          p_address_line: string;
          p_contact_phone: string;
          p_description: string;
          p_landmark: string;
          p_local_level_id: number;
          p_problem_details: string;
          p_provider_service_id: string;
          p_request_id?: string;
          p_slot_end: string;
          p_slot_start: string;
          p_special_instructions: string;
          p_ward: number;
        };
        Returns: {
          booking_id: string;
          booking_reference: string;
        }[];
      };
      custom_access_token_hook: { Args: { event: Json }; Returns: Json };
      has_permission: { Args: { p_permission: string }; Returns: boolean };
      has_role: { Args: { p_role: Database["public"]["Enums"]["app_role"] }; Returns: boolean };
      is_active_user: { Args: Record<PropertyKey, never>; Returns: boolean };
      is_staff: { Args: Record<PropertyKey, never>; Returns: boolean };
      list_public_categories: {
        Args: Record<PropertyKey, never>;
        Returns: {
          description: string;
          icon: string;
          id: string;
          image_path: string;
          name_en: string;
          name_ne: string;
          provider_count: number;
          slug: string;
          sort_order: number;
        }[];
      };
      my_bookings_overlapping: {
        Args: { p_end: string; p_start: string };
        Returns: {
          booking_id: string;
          reference: string;
          requested_slot: unknown;
          status: Database["public"]["Enums"]["booking_status"];
        }[];
      };
      my_permissions: { Args: Record<PropertyKey, never>; Returns: string[] };
      my_roles: {
        Args: Record<PropertyKey, never>;
        Returns: Database["public"]["Enums"]["app_role"][];
      };
      popular_locations: {
        Args: { p_limit?: number };
        Returns: {
          district_id: number;
          district_name: string;
          district_slug: string;
          provider_count: number;
          province_name: string;
        }[];
      };
      post_booking_message: {
        Args: { p_body: string; p_booking_id: string; p_kind?: string };
        Returns: string;
      };
      propose_booking_quote: {
        Args: { p_amount: number; p_booking_id: string; p_notes: string };
        Returns: string;
      };
      public_provider_reviews: {
        Args: { p_limit?: number; p_offset?: number; p_provider_id: string };
        Returns: {
          body: string;
          created_at: string;
          id: string;
          is_demo: boolean;
          provider_replied_at: string;
          provider_reply: string;
          rating: number;
          reviewer_name: string;
          service_title: string;
          total_count: number;
        }[];
      };
      record_document_access: {
        Args: { p_document_id: string; p_request_id?: string };
        Returns: string;
      };
      register_verification_document: {
        Args: {
          p_application_id: string;
          p_credential_type: Database["public"]["Enums"]["credential_type"];
          p_mime_type: string;
          p_original_filename: string;
          p_sha256: string;
          p_size_bytes: number;
          p_storage_path: string;
        };
        Returns: string;
      };
      remove_verification_document: { Args: { p_document_id: string }; Returns: string };
      respond_booking_quote: {
        Args: { p_accept: boolean; p_quote_id: string };
        Returns: undefined;
      };
      search_providers: {
        Args: {
          p_available_on?: string;
          p_category_slug?: string;
          p_district_id?: number;
          p_limit?: number;
          p_local_level_id?: number;
          p_location?: string;
          p_max_price?: number;
          p_min_experience?: number;
          p_min_price?: number;
          p_min_rating?: number;
          p_offset?: number;
          p_province_id?: number;
          p_q?: string;
          p_sort?: string;
          p_verified_only?: boolean;
        };
        Returns: {
          accepting_bookings: boolean;
          approved_at: string;
          credential_types: Database["public"]["Enums"]["credential_type"][];
          district_name: string;
          has_quote_only_services: boolean;
          headline: string;
          id: string;
          is_featured: boolean;
          location_name: string;
          photo_path: string;
          primary_category: string;
          public_name: string;
          rating_avg: number;
          rating_count: number;
          slug: string;
          starting_price: number;
          starting_price_type: Database["public"]["Enums"]["pricing_type"];
          total_count: number;
          years_experience: number;
        }[];
      };
      set_provider_availability: { Args: { p_windows: Json }; Returns: number };
      set_provider_service_areas: { Args: { p_local_level_ids: number[] }; Returns: number };
      start_verification_application: { Args: Record<PropertyKey, never>; Returns: string };
      submit_verification_application: {
        Args: { p_application_id: string; p_request_id?: string };
        Returns: undefined;
      };
    };
    Enums: {
      account_status: "ACTIVE" | "SUSPENDED" | "PENDING_DELETION" | "DELETED";
      app_role: "CUSTOMER" | "PROVIDER" | "MODERATOR" | "ADMIN" | "SUPER_ADMIN";
      booking_actor: "CUSTOMER" | "PROVIDER" | "ADMIN" | "SYSTEM";
      booking_status:
        | "PENDING"
        | "ACCEPTED"
        | "RESCHEDULE_REQUESTED"
        | "IN_PROGRESS"
        | "COMPLETION_PENDING"
        | "COMPLETED"
        | "REJECTED"
        | "CANCELLED"
        | "DISPUTED";
      complaint_priority: "LOW" | "MEDIUM" | "HIGH" | "URGENT";
      complaint_status: "OPEN" | "UNDER_REVIEW" | "WAITING_FOR_RESPONSE" | "RESOLVED" | "CLOSED";
      credential_review_result: "PENDING" | "ACCEPTED" | "REJECTED" | "NOT_APPLICABLE";
      credential_type: "IDENTITY" | "QUALIFICATION" | "ADDRESS" | "REFERENCE" | "OTHER";
      local_level_type: "METROPOLITAN" | "SUB_METROPOLITAN" | "MUNICIPALITY" | "RURAL_MUNICIPALITY";
      moderation_status: "ACTIVE" | "FLAGGED" | "HIDDEN" | "REMOVED";
      notification_channel: "IN_APP" | "EMAIL" | "SMS";
      outbox_status: "PENDING" | "PROCESSING" | "SENT" | "FAILED" | "DEAD";
      payment_status: "PENDING" | "SUCCESS" | "FAILED" | "REFUNDED" | "PARTIALLY_REFUNDED";
      pricing_type: "FIXED" | "STARTING_FROM" | "HOURLY" | "REQUIRES_INSPECTION" | "CUSTOM_QUOTE";
      provider_status:
        "ONBOARDING" | "PENDING_VERIFICATION" | "ACTIVE" | "SUSPENDED" | "DEACTIVATED";
      verification_status:
        | "DRAFT"
        | "SUBMITTED"
        | "UNDER_REVIEW"
        | "ADDITIONAL_INFORMATION_REQUIRED"
        | "APPROVED"
        | "REJECTED"
        | "EXPIRED";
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
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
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
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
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
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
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
    keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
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
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      account_status: ["ACTIVE", "SUSPENDED", "PENDING_DELETION", "DELETED"],
      app_role: ["CUSTOMER", "PROVIDER", "MODERATOR", "ADMIN", "SUPER_ADMIN"],
      booking_actor: ["CUSTOMER", "PROVIDER", "ADMIN", "SYSTEM"],
      booking_status: [
        "PENDING",
        "ACCEPTED",
        "RESCHEDULE_REQUESTED",
        "IN_PROGRESS",
        "COMPLETION_PENDING",
        "COMPLETED",
        "REJECTED",
        "CANCELLED",
        "DISPUTED",
      ],
      complaint_priority: ["LOW", "MEDIUM", "HIGH", "URGENT"],
      complaint_status: ["OPEN", "UNDER_REVIEW", "WAITING_FOR_RESPONSE", "RESOLVED", "CLOSED"],
      credential_review_result: ["PENDING", "ACCEPTED", "REJECTED", "NOT_APPLICABLE"],
      credential_type: ["IDENTITY", "QUALIFICATION", "ADDRESS", "REFERENCE", "OTHER"],
      local_level_type: ["METROPOLITAN", "SUB_METROPOLITAN", "MUNICIPALITY", "RURAL_MUNICIPALITY"],
      moderation_status: ["ACTIVE", "FLAGGED", "HIDDEN", "REMOVED"],
      notification_channel: ["IN_APP", "EMAIL", "SMS"],
      outbox_status: ["PENDING", "PROCESSING", "SENT", "FAILED", "DEAD"],
      payment_status: ["PENDING", "SUCCESS", "FAILED", "REFUNDED", "PARTIALLY_REFUNDED"],
      pricing_type: ["FIXED", "STARTING_FROM", "HOURLY", "REQUIRES_INSPECTION", "CUSTOM_QUOTE"],
      provider_status: ["ONBOARDING", "PENDING_VERIFICATION", "ACTIVE", "SUSPENDED", "DEACTIVATED"],
      verification_status: [
        "DRAFT",
        "SUBMITTED",
        "UNDER_REVIEW",
        "ADDITIONAL_INFORMATION_REQUIRED",
        "APPROVED",
        "REJECTED",
        "EXPIRED",
      ],
    },
  },
} as const;
