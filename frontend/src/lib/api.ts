import type {
  AIAnalysisResult,
  CaseRecord,
  DraftType,
  EvidenceRecord,
  FollowupRecord,
  TimelineStep,
} from "./types";

const API_BASE_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000").replace(
  /\/$/,
  ""
);

async function postJson<T>(path: string, payload: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  } catch {
    throw new Error(
      `Cannot reach ProofTrail AI backend at ${API_BASE_URL}. Ensure FastAPI is running.`
    );
  }

  if (!res.ok) {
    let detail = `Request failed with status ${res.status}`;
    try {
      const data = await res.json();
      if (typeof data?.detail === "string") detail = data.detail;
      else if (typeof data?.message === "string") detail = data.message;
    } catch {
      // ignore non-JSON error body
    }
    throw new Error(detail);
  }

  return res.json();
}

export async function analyzeCaseApi(payload: {
  case_id?: string;
  product_name: string;
  amount: number;
  purchase_date: string;
  seller: string;
  problem: string;
  delivery_date?: string | null;
  damage_reported_date?: string | null;
  seller_response?: string | null;
  requested_resolution?: string | null;
  language?: string;
  evidences?: Array<{
    file_name: string;
    file_type: string;
    file_hash?: string;
    uploaded_at?: string;
    extracted_text?: string;
  }>;
}): Promise<AIAnalysisResult> {
  return postJson<AIAnalysisResult>("/api/analyze-case", payload);
}

export interface ChatApiResult {
  reply: string;
  prompt_tokens: number;
  completion_tokens: number;
  total_tokens: number;
  cost_usd: number;
  cost_inr: number;
  model: string;
}

export async function chatApi(payload: {
  case_id?: string;
  messages: Array<{ role: "system" | "user" | "assistant"; content: string }>;
  temperature: number;
  max_tokens: number;
  custom_instructions?: string;
  language?: string;
  case_context?: Record<string, unknown>;
}): Promise<ChatApiResult> {
  return postJson<ChatApiResult>("/api/chat", payload);
}

export interface GenerateComplaintApiResult {
  subject: string;
  draft: string;
  draft_type: DraftType;
  escalation_channel: string;
  facts_used: string[];
}

export async function generateComplaintApi(payload: {
  case_data: Record<string, unknown>;
  type: DraftType;
  language?: string;
  custom_instructions?: string;
}): Promise<GenerateComplaintApiResult> {
  return postJson<GenerateComplaintApiResult>("/api/generate-complaint", payload);
}

export function buildCaseTimeline(
  caseRecord: CaseRecord,
  evidences: EvidenceRecord[],
  followups: FollowupRecord[]
): TimelineStep[] {
  const invoiceEvidence = evidences.filter((e) =>
    /invoice|receipt|bill|order|pdf/i.test(e.file_name + " " + e.file_type)
  );
  const deliveryEvidence = evidences.filter((e) =>
    /deliver|pod|track|dispatch|ship/i.test(e.file_name)
  );
  const damageEvidence = evidences.filter((e) =>
    e.file_type.startsWith("image/") ||
    /damage|defect|unbox|photo|screenshot|chat|email|eml/i.test(e.file_name)
  );

  const step1: TimelineStep = {
    stepNumber: 1,
    title: "Purchase Made",
    date: caseRecord.purchase_date,
    status: caseRecord.purchase_date ? "Completed" : "Missing Proof",
    description: `Purchased ${caseRecord.product_name} from ${caseRecord.seller} for Rs. ${Number(
      caseRecord.amount
    ).toLocaleString("en-IN")}.`,
    linkedEvidences: invoiceEvidence,
  };

  const step2: TimelineStep = {
    stepNumber: 2,
    title: "Product Delivered",
    date: caseRecord.delivery_date || null,
    status: caseRecord.delivery_date ? "Completed" : "Missing Proof",
    description: caseRecord.delivery_date
      ? `Delivery recorded on ${caseRecord.delivery_date}.`
      : "Delivery date is missing. Add delivery date or delivery proof so timelines stay legally accurate.",
    linkedEvidences: deliveryEvidence,
  };

  const step3: TimelineStep = {
    stepNumber: 3,
    title: "Damage Reported",
    date: caseRecord.damage_reported_date || caseRecord.created_at.slice(0, 10),
    status:
      damageEvidence.length > 0 || Boolean(caseRecord.damage_reported_date)
        ? "Completed"
        : "In Progress",
    description: caseRecord.problem,
    linkedEvidences: damageEvidence,
  };

  const hasComplaintPrep = Boolean(caseRecord.ai_analysis) || followups.length > 0;
  const step4: TimelineStep = {
    stepNumber: 4,
    title: "Complaint Preparation",
    date: hasComplaintPrep ? (caseRecord.updated_at || caseRecord.created_at).slice(0, 10) : null,
    status:
      caseRecord.status === "resolved"
        ? "Completed"
        : hasComplaintPrep
        ? "In Progress"
        : "Pending",
    description: caseRecord.ai_analysis
      ? `Recommended channel: ${caseRecord.ai_analysis.escalation_recommendation.channel}. ${caseRecord.ai_analysis.escalation_recommendation.next_step}`
      : "Run AI Analysis and generate verified complaint draft for Seller / National Consumer Helpline / Consumer Forum.",
    linkedEvidences: evidences.slice(0, 3),
  };

  return [step1, step2, step3, step4];
}
