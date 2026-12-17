export type CaseStatus = "open" | "awaiting_response" | "escalated" | "resolved";
export type LanguageOption = "English" | "Tamil" | "Tanglish";
export type FollowupChannel = "Seller" | "Consumer Helpline" | "Consumer Forum";
export type FollowupStatus = "Pending" | "Done";
export type DraftType = "complaint_email" | "refund_request" | "followup_message";

export interface PrivacySettings {
  redact_pii: boolean;
  retain_chat_history: boolean;
  audit_notifications: boolean;
}

export interface UserProfile {
  id: string;
  email: string;
  name: string;
  language: LanguageOption;
  custom_instructions: string;
  privacy_settings: PrivacySettings;
  created_at: string;
}

export interface EscalationRecommendation {
  channel: FollowupChannel;
  reason: string;
  next_step: string;
}

export interface AIAnalysisResult {
  product: string;
  purchase_amount: string;
  problem: string;
  seller_response: string;
  requested_resolution: string;
  missing_evidence: string[];
  missing_questions: string[];
  escalation_recommendation: EscalationRecommendation;
  summary_notes?: string;
}

export interface CaseRecord {
  id: string;
  user_id: string;
  product_name: string;
  amount: number;
  purchase_date: string;
  seller: string;
  problem: string;
  status: CaseStatus;
  delivery_date?: string | null;
  damage_reported_date?: string | null;
  seller_response?: string | null;
  requested_resolution?: string | null;
  ai_analysis?: AIAnalysisResult | null;
  created_at: string;
  updated_at?: string;
}

export interface EvidenceRecord {
  id: string;
  case_id: string;
  file_name: string;
  file_url: string;
  storage_path: string;
  file_hash: string;
  file_type: string;
  file_size: number;
  extracted_text?: string;
  uploaded_at: string;
}

export interface MessageRecord {
  id: string;
  case_id: string;
  role: "system" | "user" | "assistant";
  content: string;
  tokens_used: number;
  prompt_tokens?: number;
  completion_tokens?: number;
  cost: number;
  cost_inr?: number;
  created_at: string;
}

export interface FollowupRecord {
  id: string;
  case_id: string;
  date: string;
  channel: FollowupChannel;
  status: FollowupStatus;
  notes: string;
  created_at?: string;
}

export interface ComplaintDraftRecord {
  id: string;
  case_id: string;
  draft_type: DraftType;
  subject: string;
  content: string;
  created_at: string;
  updated_at?: string;
}

export interface AuditLogRecord {
  id: string;
  case_id: string;
  user_id: string;
  action: string;
  details: Record<string, unknown>;
  created_at: string;
}

export interface TimelineStep {
  stepNumber: number;
  title: string;
  date: string | null;
  status: "Completed" | "In Progress" | "Missing Proof" | "Pending";
  description: string;
  linkedEvidences: EvidenceRecord[];
}
