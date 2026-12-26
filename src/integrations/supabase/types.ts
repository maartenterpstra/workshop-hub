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
      abstract_authors: {
        Row: {
          abstract_id: string
          affiliation: string | null
          author_order: number
          email: string | null
          id: string
          is_presenting: boolean
          is_substitute: boolean
          name: string
          on_behalf_of_name: string | null
        }
        ComputedFields: never
        Insert: {
          abstract_id: string
          affiliation?: string | null
          author_order?: number
          email?: string | null
          id?: string
          is_presenting?: boolean
          is_substitute?: boolean
          name: string
          on_behalf_of_name?: string | null
        }
        Update: {
          abstract_id?: string
          affiliation?: string | null
          author_order?: number
          email?: string | null
          id?: string
          is_presenting?: boolean
          is_substitute?: boolean
          name?: string
          on_behalf_of_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "abstract_authors_abstract_id_fkey"
            columns: ["abstract_id"]
            isOneToOne: false
            referencedRelation: "abstracts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "abstract_authors_abstract_id_fkey"
            columns: ["abstract_id"]
            isOneToOne: false
            referencedRelation: "reviewer_abstract_view"
            referencedColumns: ["id"]
          },
        ]
      }
      abstract_decision_responses: {
        Row: {
          abstract_id: string
          attendance: string
          consent_text_version: string
          original_decision: string
          publication_consent: boolean
          responded_at: string
          responded_by: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          abstract_id: string
          attendance: string
          consent_text_version?: string
          original_decision: string
          publication_consent?: boolean
          responded_at?: string
          responded_by: string
          updated_at?: string
        }
        Update: {
          abstract_id?: string
          attendance?: string
          consent_text_version?: string
          original_decision?: string
          publication_consent?: boolean
          responded_at?: string
          responded_by?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "abstract_decision_responses_abstract_id_fkey"
            columns: ["abstract_id"]
            isOneToOne: true
            referencedRelation: "abstracts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "abstract_decision_responses_abstract_id_fkey"
            columns: ["abstract_id"]
            isOneToOne: true
            referencedRelation: "reviewer_abstract_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "abstract_decision_responses_responded_by_fkey"
            columns: ["responded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      abstract_decisions: {
        Row: {
          abstract_id: string
          confirmed_at: string | null
          confirmed_by: string | null
          decided_at: string
          decided_by: string | null
          decision: string
          emailed_at: string | null
          note: string | null
          revision_due_at: string | null
        }
        ComputedFields: never
        Insert: {
          abstract_id: string
          confirmed_at?: string | null
          confirmed_by?: string | null
          decided_at?: string
          decided_by?: string | null
          decision: string
          emailed_at?: string | null
          note?: string | null
          revision_due_at?: string | null
        }
        Update: {
          abstract_id?: string
          confirmed_at?: string | null
          confirmed_by?: string | null
          decided_at?: string
          decided_by?: string | null
          decision?: string
          emailed_at?: string | null
          note?: string | null
          revision_due_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "abstract_decisions_abstract_id_fkey"
            columns: ["abstract_id"]
            isOneToOne: true
            referencedRelation: "abstracts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "abstract_decisions_abstract_id_fkey"
            columns: ["abstract_id"]
            isOneToOne: true
            referencedRelation: "reviewer_abstract_view"
            referencedColumns: ["id"]
          },
        ]
      }
      abstract_disclosures: {
        Row: {
          abstract_id: string
          ai_use: string
          funding_coi: string | null
          prior_status: string | null
          prior_submission: boolean
          prior_venue: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          abstract_id: string
          ai_use?: string
          funding_coi?: string | null
          prior_status?: string | null
          prior_submission?: boolean
          prior_venue?: string | null
          updated_at?: string
        }
        Update: {
          abstract_id?: string
          ai_use?: string
          funding_coi?: string | null
          prior_status?: string | null
          prior_submission?: boolean
          prior_venue?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "abstract_disclosures_abstract_id_fkey"
            columns: ["abstract_id"]
            isOneToOne: true
            referencedRelation: "abstracts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "abstract_disclosures_abstract_id_fkey"
            columns: ["abstract_id"]
            isOneToOne: true
            referencedRelation: "reviewer_abstract_view"
            referencedColumns: ["id"]
          },
        ]
      }
      abstract_publications: {
        Row: {
          abstract_id: string | null
          abstract_text: string
          community_id: string | null
          created_at: string
          creators: NonNullable<Json>
          doi: string | null
          environment: string
          error: string | null
          id: string
          kind: string
          pdf_url: string | null
          permission_confirmed_at: string | null
          permission_confirmed_by: string | null
          prepared_at: string | null
          published_at: string | null
          record_url: string | null
          rights_confirmed: boolean
          session_name: string | null
          slug: string
          source_file_path: string | null
          source_key: string
          status: string
          title: string
          zenodo_id: number | null
        }
        ComputedFields: never
        Insert: {
          abstract_id?: string | null
          abstract_text?: string
          community_id?: string | null
          created_at?: string
          creators?: NonNullable<Json>
          doi?: string | null
          environment?: string
          error?: string | null
          id?: string
          kind: string
          pdf_url?: string | null
          permission_confirmed_at?: string | null
          permission_confirmed_by?: string | null
          prepared_at?: string | null
          published_at?: string | null
          record_url?: string | null
          rights_confirmed?: boolean
          session_name?: string | null
          slug: string
          source_file_path?: string | null
          source_key: string
          status?: string
          title: string
          zenodo_id?: number | null
        }
        Update: {
          abstract_id?: string | null
          abstract_text?: string
          community_id?: string | null
          created_at?: string
          creators?: NonNullable<Json>
          doi?: string | null
          environment?: string
          error?: string | null
          id?: string
          kind?: string
          pdf_url?: string | null
          permission_confirmed_at?: string | null
          permission_confirmed_by?: string | null
          prepared_at?: string | null
          published_at?: string | null
          record_url?: string | null
          rights_confirmed?: boolean
          session_name?: string | null
          slug?: string
          source_file_path?: string | null
          source_key?: string
          status?: string
          title?: string
          zenodo_id?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "abstract_publications_abstract_id_fkey"
            columns: ["abstract_id"]
            isOneToOne: false
            referencedRelation: "abstracts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "abstract_publications_abstract_id_fkey"
            columns: ["abstract_id"]
            isOneToOne: false
            referencedRelation: "reviewer_abstract_view"
            referencedColumns: ["id"]
          },
        ]
      }
      abstracts: {
        Row: {
          abstract_number: number | null
          background: string | null
          conclusion: string | null
          figure_paths: string[] | null
          file_path: string | null
          id: string
          methods: string | null
          original_topic_id: string | null
          pdf_anon_checked_at: string | null
          results: string | null
          reviewers_confirmed_at: string | null
          reviewers_confirmed_by: string | null
          second_topic_id: string | null
          status: Database["public"]["Enums"]["abstract_status"]
          submitted_at: string
          submitted_by: string
          title: string
          topic_id: string | null
          updated_at: string
          word_count: number | null
        }
        ComputedFields: never
        Insert: {
          abstract_number?: number | null
          background?: string | null
          conclusion?: string | null
          figure_paths?: string[] | null
          file_path?: string | null
          id?: string
          methods?: string | null
          original_topic_id?: string | null
          pdf_anon_checked_at?: string | null
          results?: string | null
          reviewers_confirmed_at?: string | null
          reviewers_confirmed_by?: string | null
          second_topic_id?: string | null
          status?: Database["public"]["Enums"]["abstract_status"]
          submitted_at?: string
          submitted_by: string
          title: string
          topic_id?: string | null
          updated_at?: string
          word_count?: number | null
        }
        Update: {
          abstract_number?: number | null
          background?: string | null
          conclusion?: string | null
          figure_paths?: string[] | null
          file_path?: string | null
          id?: string
          methods?: string | null
          original_topic_id?: string | null
          pdf_anon_checked_at?: string | null
          results?: string | null
          reviewers_confirmed_at?: string | null
          reviewers_confirmed_by?: string | null
          second_topic_id?: string | null
          status?: Database["public"]["Enums"]["abstract_status"]
          submitted_at?: string
          submitted_by?: string
          title?: string
          topic_id?: string | null
          updated_at?: string
          word_count?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "abstracts_original_topic_id_fkey"
            columns: ["original_topic_id"]
            isOneToOne: false
            referencedRelation: "topics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "abstracts_second_topic_id_fkey"
            columns: ["second_topic_id"]
            isOneToOne: false
            referencedRelation: "topics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "abstracts_topic_id_fkey"
            columns: ["topic_id"]
            isOneToOne: false
            referencedRelation: "topics"
            referencedColumns: ["id"]
          },
        ]
      }
      app_config: {
        Row: {
          abstracts_public_at: string
          author_response_closes_at: string
          debug_mode: boolean
          dois_public_at: string
          id: boolean
          online_poster_score_threshold: number
          online_score_threshold: number
          presenter_change_closes_at: string | null
          review_closes_at: string | null
          schedule_published_at: string | null
          submission_closes_at: string | null
          submission_opens_at: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          abstracts_public_at?: string
          author_response_closes_at?: string
          debug_mode?: boolean
          dois_public_at?: string
          id?: boolean
          online_poster_score_threshold?: number
          online_score_threshold?: number
          presenter_change_closes_at?: string | null
          review_closes_at?: string | null
          schedule_published_at?: string | null
          submission_closes_at?: string | null
          submission_opens_at?: string | null
          updated_at?: string
        }
        Update: {
          abstracts_public_at?: string
          author_response_closes_at?: string
          debug_mode?: boolean
          dois_public_at?: string
          id?: boolean
          online_poster_score_threshold?: number
          online_score_threshold?: number
          presenter_change_closes_at?: string | null
          review_closes_at?: string | null
          schedule_published_at?: string | null
          submission_closes_at?: string | null
          submission_opens_at?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      email_log: {
        Row: {
          abstract_id: string | null
          error: string | null
          id: string
          kind: string
          recipient_email: string
          sent_at: string
          sent_by: string | null
          status: string
          subject: string
        }
        ComputedFields: never
        Insert: {
          abstract_id?: string | null
          error?: string | null
          id?: string
          kind?: string
          recipient_email: string
          sent_at?: string
          sent_by?: string | null
          status: string
          subject: string
        }
        Update: {
          abstract_id?: string | null
          error?: string | null
          id?: string
          kind?: string
          recipient_email?: string
          sent_at?: string
          sent_by?: string | null
          status?: string
          subject?: string
        }
        Relationships: [
          {
            foreignKeyName: "email_log_abstract_id_fkey"
            columns: ["abstract_id"]
            isOneToOne: false
            referencedRelation: "abstracts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "email_log_abstract_id_fkey"
            columns: ["abstract_id"]
            isOneToOne: false
            referencedRelation: "reviewer_abstract_view"
            referencedColumns: ["id"]
          },
        ]
      }
      newsletter_subscribers: {
        Row: {
          consent_at: string
          created_at: string
          email: string
          id: string
          name: string | null
          resend_contact_id: string | null
          resubscribe_expires_at: string | null
          resubscribe_sent_at: string | null
          resubscribe_token: string | null
          unsubscribe_token: string
          unsubscribed_at: string | null
        }
        ComputedFields: never
        Insert: {
          consent_at?: string
          created_at?: string
          email: string
          id?: string
          name?: string | null
          resend_contact_id?: string | null
          resubscribe_expires_at?: string | null
          resubscribe_sent_at?: string | null
          resubscribe_token?: string | null
          unsubscribe_token?: string
          unsubscribed_at?: string | null
        }
        Update: {
          consent_at?: string
          created_at?: string
          email?: string
          id?: string
          name?: string | null
          resend_contact_id?: string | null
          resubscribe_expires_at?: string | null
          resubscribe_sent_at?: string | null
          resubscribe_token?: string | null
          unsubscribe_token?: string
          unsubscribed_at?: string | null
        }
        Relationships: []
      }
      profiles: {
        Row: {
          affiliation: string | null
          created_at: string
          email: string | null
          full_name: string | null
          id: string
          must_change_password: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          affiliation?: string | null
          created_at?: string
          email?: string | null
          full_name?: string | null
          id: string
          must_change_password?: boolean
          updated_at?: string
        }
        Update: {
          affiliation?: string | null
          created_at?: string
          email?: string | null
          full_name?: string | null
          id?: string
          must_change_password?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      review_assignment_history: {
        Row: {
          abstract_id: string
          changed_at: string
          changed_by: string | null
          id: string
          new_reviewer_id: string | null
          old_reviewer_id: string | null
          reason: string
        }
        ComputedFields: never
        Insert: {
          abstract_id: string
          changed_at?: string
          changed_by?: string | null
          id?: string
          new_reviewer_id?: string | null
          old_reviewer_id?: string | null
          reason: string
        }
        Update: {
          abstract_id?: string
          changed_at?: string
          changed_by?: string | null
          id?: string
          new_reviewer_id?: string | null
          old_reviewer_id?: string | null
          reason?: string
        }
        Relationships: [
          {
            foreignKeyName: "review_assignment_history_abstract_id_fkey"
            columns: ["abstract_id"]
            isOneToOne: false
            referencedRelation: "abstracts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "review_assignment_history_abstract_id_fkey"
            columns: ["abstract_id"]
            isOneToOne: false
            referencedRelation: "reviewer_abstract_view"
            referencedColumns: ["id"]
          },
        ]
      }
      review_assignments: {
        Row: {
          abstract_id: string
          assigned_at: string
          decline_reason: string | null
          id: string
          reviewer_id: string
          status: Database["public"]["Enums"]["assignment_status"]
        }
        ComputedFields: never
        Insert: {
          abstract_id: string
          assigned_at?: string
          decline_reason?: string | null
          id?: string
          reviewer_id: string
          status?: Database["public"]["Enums"]["assignment_status"]
        }
        Update: {
          abstract_id?: string
          assigned_at?: string
          decline_reason?: string | null
          id?: string
          reviewer_id?: string
          status?: Database["public"]["Enums"]["assignment_status"]
        }
        Relationships: [
          {
            foreignKeyName: "review_assignments_abstract_id_fkey"
            columns: ["abstract_id"]
            isOneToOne: false
            referencedRelation: "abstracts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "review_assignments_abstract_id_fkey"
            columns: ["abstract_id"]
            isOneToOne: false
            referencedRelation: "reviewer_abstract_view"
            referencedColumns: ["id"]
          },
        ]
      }
      review_drafts: {
        Row: {
          assignment_id: string
          draft: NonNullable<Json>
          reviewer_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assignment_id: string
          draft?: NonNullable<Json>
          reviewer_id: string
          updated_at?: string
        }
        Update: {
          assignment_id?: string
          draft?: NonNullable<Json>
          reviewer_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "review_drafts_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: true
            referencedRelation: "review_assignments"
            referencedColumns: ["id"]
          },
        ]
      }
      review_late_permissions: {
        Row: {
          assignment_id: string
          expires_at: string
          reviewer_id: string
        }
        ComputedFields: never
        Insert: {
          assignment_id: string
          expires_at: string
          reviewer_id: string
        }
        Update: {
          assignment_id?: string
          expires_at?: string
          reviewer_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "review_late_permissions_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: true
            referencedRelation: "review_assignments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "review_late_permissions_reviewer_id_fkey"
            columns: ["reviewer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      reviewer_expertise: {
        Row: {
          created_at: string
          id: string
          reviewer_id: string
          topic_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          reviewer_id: string
          topic_id: string
        }
        Update: {
          created_at?: string
          id?: string
          reviewer_id?: string
          topic_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reviewer_expertise_topic_id_fkey"
            columns: ["topic_id"]
            isOneToOne: false
            referencedRelation: "topics"
            referencedColumns: ["id"]
          },
        ]
      }
      reviewer_notes: {
        Row: {
          assignment_id: string
          notes: string | null
          reviewer_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assignment_id: string
          notes?: string | null
          reviewer_id: string
          updated_at?: string
        }
        Update: {
          assignment_id?: string
          notes?: string | null
          reviewer_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "reviewer_notes_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: true
            referencedRelation: "review_assignments"
            referencedColumns: ["id"]
          },
        ]
      }
      reviews: {
        Row: {
          assignment_id: string
          comments_for_authors: string | null
          comments_for_soc: string | null
          feedback_improve: string | null
          feedback_tips: string | null
          feedback_value: string | null
          id: string
          recommendation:
            | Database["public"]["Enums"]["review_recommendation"]
            | null
          score_fit_session: number | null
          score_methods: number | null
          score_novelty: number | null
          score_relevance: number | null
          score_reproducibility: number | null
          score_technical: number | null
          submitted_at: string
        }
        ComputedFields: never
        Insert: {
          assignment_id: string
          comments_for_authors?: string | null
          comments_for_soc?: string | null
          feedback_improve?: string | null
          feedback_tips?: string | null
          feedback_value?: string | null
          id?: string
          recommendation?:
            | Database["public"]["Enums"]["review_recommendation"]
            | null
          score_fit_session?: number | null
          score_methods?: number | null
          score_novelty?: number | null
          score_relevance?: number | null
          score_reproducibility?: number | null
          score_technical?: number | null
          submitted_at?: string
        }
        Update: {
          assignment_id?: string
          comments_for_authors?: string | null
          comments_for_soc?: string | null
          feedback_improve?: string | null
          feedback_tips?: string | null
          feedback_value?: string | null
          id?: string
          recommendation?:
            | Database["public"]["Enums"]["review_recommendation"]
            | null
          score_fit_session?: number | null
          score_methods?: number | null
          score_novelty?: number | null
          score_relevance?: number | null
          score_reproducibility?: number | null
          score_technical?: number | null
          submitted_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "reviews_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: true
            referencedRelation: "review_assignments"
            referencedColumns: ["id"]
          },
        ]
      }
      schedule_slots: {
        Row: {
          abstract_id: string
          end_time: string | null
          kind: string
          position: number
          session_id: string
          start_time: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          abstract_id: string
          end_time?: string | null
          kind: string
          position?: number
          session_id: string
          start_time?: string | null
          updated_at?: string
        }
        Update: {
          abstract_id?: string
          end_time?: string | null
          kind?: string
          position?: number
          session_id?: string
          start_time?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "schedule_slots_abstract_id_fkey"
            columns: ["abstract_id"]
            isOneToOne: true
            referencedRelation: "abstracts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "schedule_slots_abstract_id_fkey"
            columns: ["abstract_id"]
            isOneToOne: true
            referencedRelation: "reviewer_abstract_view"
            referencedColumns: ["id"]
          },
        ]
      }
      soc_members: {
        Row: {
          created_at: string
          email: string
          id: string
          name: string
          sessions: string[]
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          name: string
          sessions?: string[]
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          name?: string
          sessions?: string[]
        }
        Relationships: []
      }
      submission_errors: {
        Row: {
          created_at: string
          file_size: number | null
          file_type: string | null
          id: string
          message: string | null
          step: string
          user_agent: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          file_size?: number | null
          file_type?: string | null
          id?: string
          message?: string | null
          step: string
          user_agent?: string | null
          user_id?: string
        }
        Update: {
          created_at?: string
          file_size?: number | null
          file_type?: string | null
          id?: string
          message?: string | null
          step?: string
          user_agent?: string | null
          user_id?: string
        }
        Relationships: []
      }
      topics: {
        Row: {
          created_at: string
          display_order: number
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_order?: number
          id?: string
          name: string
        }
        Update: {
          created_at?: string
          display_order?: number
          id?: string
          name?: string
        }
        Relationships: []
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
      reviewer_abstract_view: {
        Row: {
          background: string | null
          conclusion: string | null
          file_path: string | null
          id: string | null
          methods: string | null
          results: string | null
          status: Database["public"]["Enums"]["abstract_status"] | null
          submitted_at: string | null
          title: string | null
          topic_id: string | null
          topic_name: string | null
          word_count: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "abstracts_topic_id_fkey"
            columns: ["topic_id"]
            isOneToOne: false
            referencedRelation: "topics"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      admin_author_conflicts: {
        Args: Record<PropertyKey, never>
        Returns: {
          abstract_id: string
          abstract_number: number
          assignment_id: string
          has_review: boolean
          reviewer_email: string
          reviewer_name: string
          title: string
        }[]
      }
      admin_declined_reviews: {
        Args: Record<PropertyKey, never>
        Returns: {
          abstract_id: string
          abstract_number: number
          active_reviewers: number
          assignment_id: string
          decline_reason: string
          reviewer_email: string
          reviewer_name: string
          title: string
        }[]
      }
      admin_reviewer_status: {
        Args: Record<PropertyKey, never>
        Returns: {
          assigned: number
          email: string
          full_name: string
          last_sign_in_at: string
          must_change_password: boolean
          reviewed: number
          reviewer_id: string
        }[]
      }
      complete_password_change: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      decline_review: {
        Args: { _assignment_id: string; _reason?: string }
        Returns: undefined
      }
      get_coauthored_author_lists: {
        Args: Record<PropertyKey, never>
        Returns: {
          abstract_id: string
          author_order: number
          has_email: boolean
          is_presenting: boolean
          is_self: boolean
          name: string
        }[]
      }
      get_my_review_feedback: {
        Args: { _abstract_id: string }
        Returns: {
          feedback_improve: string
          feedback_tips: string
          feedback_value: string
        }[]
      }
      get_presenter_options: {
        Args: { _abstract_id: string }
        Returns: {
          affiliation: string
          author_order: number
          id: string
          is_presenting: boolean
          is_substitute: boolean
          name: string
          on_behalf_of_name: string
        }[]
      }
      get_public_abstracts: {
        Args: Record<PropertyKey, never>
        Returns: {
          abstract_text: string
          author_pdf_available: boolean
          creators: Json
          doi: string
          kind: string
          pdf_url: string
          published_at: string
          record_url: string
          session_name: string
          slug: string
          title: string
        }[]
      }
      get_public_programme: {
        Args: Record<PropertyKey, never>
        Returns: {
          authors: Json
          doi: string
          end_time: string
          kind: string
          on_behalf_of: string
          presenter: string
          presenter_affiliation: string
          publication_slug: string
          session_id: string
          slot_position: number
          start_time: string
          title: string
        }[]
      }
      get_public_schedule: {
        Args: Record<PropertyKey, never>
        Returns: {
          authors: string
          end_time: string
          kind: string
          presenter: string
          session_id: string
          slot_position: number
          start_time: string
          title: string
        }[]
      }
      get_public_schedule_v2: {
        Args: Record<PropertyKey, never>
        Returns: {
          authors: string
          end_time: string
          kind: string
          presenter: string
          publication_slug: string
          session_id: string
          slot_position: number
          start_time: string
          title: string
        }[]
      }
      get_public_schedule_v3: {
        Args: Record<PropertyKey, never>
        Returns: {
          authors: Json
          doi: string
          end_time: string
          kind: string
          on_behalf_of: string
          presenter: string
          presenter_affiliation: string
          publication_slug: string
          session_id: string
          slot_position: number
          start_time: string
          title: string
        }[]
      }
      get_publication_timeline: {
        Args: Record<PropertyKey, never>
        Returns: {
          abstracts_public_at: string
          author_response_closes_at: string
          dois_public_at: string
        }[]
      }
      get_published_abstracts: {
        Args: Record<PropertyKey, never>
        Returns: {
          abstract_text: string
          creators: Json
          doi: string
          kind: string
          pdf_url: string
          published_at: string
          record_url: string
          session_name: string
          slug: string
          title: string
        }[]
      }
      get_reassignment_history: {
        Args: Record<PropertyKey, never>
        Returns: {
          abstract_id: string
          abstract_number: number
          changed_at: string
          changed_by: string
          id: string
          new_reviewer: string
          old_reviewer: string
          reason: string
          title: string
        }[]
      }
      is_own_abstract_any: {
        Args: { _abstract_id: string; _uids: string[] }
        Returns: boolean
      }
      is_super_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      mailbox_confirm: {
        Args: { _email: string; _token_hash: string; _user_id: string }
        Returns: boolean
      }
      mailbox_store_token: {
        Args: { _email: string; _token_hash: string; _user_id: string }
        Returns: boolean
      }
      mailbox_verified_for: {
        Args: { _email: string; _user_id: string }
        Returns: boolean
      }
      my_coauthor_count: { Args: Record<PropertyKey, never>; Returns: number }
      my_coauthored_abstract_ids: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      my_mailbox_verified: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      reassign_review: {
        Args: { _assignment_id: string; _reviewer_id?: string }
        Returns: string
      }
      replace_abstract_authors: {
        Args: { _abstract_id: string; _authors: Json }
        Returns: undefined
      }
      resolve_author_conflict: {
        Args: { _assignment_id: string }
        Returns: string
      }
      respond_to_decision: {
        Args: {
          _abstract_id: string
          _attending: boolean
          _publication_consent: boolean
        }
        Returns: {
          attendance: string
          decision: string
          responded_at: string
        }[]
      }
      set_presenter: {
        Args: { _abstract_id: string; _author_id?: string; _person?: Json }
        Returns: undefined
      }
      withdraw_abstract: {
        Args: { _abstract_id: string; _restore?: boolean }
        Returns: string
      }
    }
    Enums: {
      abstract_status:
        | "submitted"
        | "accepted_oral"
        | "accepted_poster"
        | "rejected"
        | "withdrawn"
        | "accepted_online"
      app_role: "author" | "reviewer" | "soc" | "admin"
      assignment_status: "pending" | "done" | "declined_coi"
      review_recommendation:
        | "accept_oral"
        | "accept_poster"
        | "reject"
        | "revise"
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
      abstract_status: [
        "submitted",
        "accepted_oral",
        "accepted_poster",
        "rejected",
        "withdrawn",
        "accepted_online",
      ],
      app_role: ["author", "reviewer", "soc", "admin"],
      assignment_status: ["pending", "done", "declined_coi"],
      review_recommendation: [
        "accept_oral",
        "accept_poster",
        "reject",
        "revise",
      ],
    },
  },
} as const
