from typing import Any, Dict, List, Literal, Optional
from pydantic import BaseModel, Field


class EvidenceInput(BaseModel):
    file_name: str
    file_type: str
    file_hash: Optional[str] = None
    uploaded_at: Optional[str] = None
    extracted_text: Optional[str] = None


class AnalyzeCaseRequest(BaseModel):
    case_id: Optional[str] = None
    product_name: str = Field(..., min_length=1)
    amount: float = Field(..., ge=0)
    purchase_date: str
    seller: str = Field(..., min_length=1)
    problem: str = Field(..., min_length=1)
    delivery_date: Optional[str] = None
    damage_reported_date: Optional[str] = None
    seller_response: Optional[str] = None
    requested_resolution: Optional[str] = None
    language: str = "English"
    evidences: List[EvidenceInput] = Field(default_factory=list)


class EscalationRecommendation(BaseModel):
    channel: Literal["Seller", "Consumer Helpline", "Consumer Forum"] = "Seller"
    reason: str = "Start with formal written notice to the seller before escalating."
    next_step: str = "Send formal complaint and attach verified evidence."


class AnalyzeCaseResponse(BaseModel):
    product: str = ""
    purchase_amount: str = ""
    problem: str = ""
    seller_response: str = "Not provided yet — awaiting seller response or proof"
    requested_resolution: str = "Refund or replacement"
    missing_evidence: List[str] = Field(default_factory=list)
    missing_questions: List[str] = Field(default_factory=list)
    escalation_recommendation: EscalationRecommendation = Field(
        default_factory=EscalationRecommendation
    )
    summary_notes: str = ""


class ChatMessageInput(BaseModel):
    role: Literal["system", "user", "assistant"]
    content: str = Field(..., min_length=1)


class ChatRequest(BaseModel):
    case_id: Optional[str] = None
    messages: List[ChatMessageInput] = Field(..., min_length=1)
    temperature: float = Field(default=0.3, ge=0.0, le=1.0)
    max_tokens: int = Field(default=512, ge=64, le=2048)
    custom_instructions: Optional[str] = None
    language: Optional[str] = "English"
    case_context: Optional[Dict[str, Any]] = None


class ChatResponse(BaseModel):
    reply: str
    prompt_tokens: int
    completion_tokens: int
    total_tokens: int
    cost_usd: float
    cost_inr: float
    model: str


class GenerateComplaintRequest(BaseModel):
    case_data: Dict[str, Any]
    type: Literal["complaint_email", "refund_request", "followup_message"]
    language: str = "English"
    custom_instructions: Optional[str] = None


class GenerateComplaintResponse(BaseModel):
    subject: str = "Consumer Grievance & Resolution Request"
    draft: str = ""
    draft_type: Literal["complaint_email", "refund_request", "followup_message"] = "complaint_email"
    escalation_channel: str = "Seller"
    facts_used: List[str] = Field(default_factory=list)


class CaseCreateRequest(BaseModel):
    product_name: str = Field(..., min_length=1)
    amount: float = Field(..., ge=0)
    purchase_date: str
    seller: str = Field(..., min_length=1)
    problem: str = Field(..., min_length=1)
    status: Literal["open", "awaiting_response", "escalated", "resolved"] = "open"
    delivery_date: Optional[str] = None
    damage_reported_date: Optional[str] = None
    seller_response: Optional[str] = ""
    requested_resolution: Optional[str] = ""
