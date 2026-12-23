
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "word_answers": {
                  Row: {
                    "answer": string,"answered_at": string,"correct": boolean,"id": number,"quality": number,"user_id": string,"word_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "answer": string,"answered_at"?: string,"correct": boolean,"id"?: never,"quality": number,"user_id": string,"word_id": string
                  }
                  Update: {
                    "answer"?: string,"answered_at"?: string,"correct"?: boolean,"id"?: never,"quality"?: number,"user_id"?: string,"word_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "word_answers_word_id_fkey"
      columns: ["word_id"]
isOneToOne: false
      referencedRelation: "words"
      referencedColumns: ["id"]
    }
                  ]
                },"word_progress": {
                  Row: {
                    "answer_count": number,"due_on": string,"easiness": number,"first_answer_correct": boolean,"interval_days": number,"last_answered_at": string,"repetitions": number,"set_id": string,"user_id": string,"word_id": string,"wrong_count": number
                  }
                  ComputedFields: never
                  Insert: {
                    "answer_count": number,"due_on": string,"easiness": number,"first_answer_correct": boolean,"interval_days": number,"last_answered_at": string,"repetitions": number,"set_id": string,"user_id": string,"word_id": string,"wrong_count": number
                  }
                  Update: {
                    "answer_count"?: number,"due_on"?: string,"easiness"?: number,"first_answer_correct"?: boolean,"interval_days"?: number,"last_answered_at"?: string,"repetitions"?: number,"set_id"?: string,"user_id"?: string,"word_id"?: string,"wrong_count"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "word_progress_set_id_fkey"
      columns: ["set_id"]
isOneToOne: false
      referencedRelation: "word_sets"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "word_progress_word_id_fkey"
      columns: ["word_id"]
isOneToOne: true
      referencedRelation: "words"
      referencedColumns: ["id"]
    }
                  ]
                },"word_sets": {
                  Row: {
                    "created_at": string,"id": string,"name": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"name": string,"user_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"name"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"words": {
                  Row: {
                    "created_at": string,"german": string,"id": string,"pair_key": string | null,"polish": string,"position": number,"set_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"german": string,"id"?: string,"pair_key"?: never,"polish": string,"position": number,"set_id": string,"user_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"german"?: string,"id"?: string,"pair_key"?: never,"polish"?: string,"position"?: number,"set_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "words_set_id_fkey"
      columns: ["set_id"]
isOneToOne: false
      referencedRelation: "word_sets"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "answer_base_form":
{ Args: { "p_text": string }; Returns: string
                           },
"answer_quality":
{ Args: { "p_answer": string,"p_german": string }; Returns: number
                           },
"answer_tolerant_form":
{ Args: { "p_base": string }; Returns: string
                           },
"answer_word":
{ Args: { "p_answer": string,"p_answer_count": number,"p_set_id": string,"p_word_id": string }; Returns: {
              "applied": boolean,"correct": boolean,"due_on": string,"expected": string,"quality": number
            }[]
                           },
"session_next":
{ Args: { "p_set_id": string }; Returns: {
              "answer_count": number,"due_count": number,"new_count": number,"polish": string,"word_id": string
            }[]
                           },
"set_progress":
{ Args: { "p_set_id": string }; Returns: {
              "answered_count": number,"now_count": number,"start_count": number,"total_count": number
            }[]
                           },
"sm2_next":
{ Args: { "p_easiness": number,"p_interval_days": number,"p_quality": number,"p_repetitions": number }; Returns: {
              "easiness": number,"interval_days": number,"repetitions": number
            }[]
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

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            
          }
        }
} as const
