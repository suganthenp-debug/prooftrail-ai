import json
import math
import re
from typing import Any, Dict, List, Optional

from fastapi import HTTPException
from google import genai
from google.genai import types

from config import get_settings
from schemas import (
    AnalyzeCaseRequest,
    AnalyzeCaseResponse,
    ChatRequest,
    ChatResponse,
    EscalationRecommendation,
    GenerateComplaintRequest,
    GenerateComplaintResponse,
)

DEFAULT_SYSTEM_PROMPT = (
    "You are ProofTrail AI, a Tamil Nadu Consumer Protection Expert. "
    "Reply in simple English or Tanglish as user prefers. "
    "Never assume missing facts, always ask for missing proof. "
    "Be helpful, professional, and clear."
)

# Estimated flash-lite pricing (USD per 1M tokens)
INPUT_COST_PER_M = 0.075
OUTPUT_COST_PER_M = 0.30

MAX_CHAT_HISTORY_TURNS = 10
FALLBACK_MODELS = ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite", "gemini-3.5-flash"]
VALID_CHANNELS = {"Seller", "Consumer Helpline", "Consumer Forum"}


def _generate_with_fallback(
    client: genai.Client,
    primary_model: str,
    contents: Any,
    config: types.GenerateContentConfig,
) -> tuple[Any, str]:
    """Call Gemini with automatic fallback on transient 503 high-demand or 429 rate limits."""
    candidates: List[str] = [primary_model]
    for m in FALLBACK_MODELS:
        if m not in candidates:
            candidates.append(m)

    last_exc: Exception | None = None
    for model_name in candidates:
        try:
            res = client.models.generate_content(
                model=model_name,
                contents=contents,
                config=config,
            )
            return res, model_name
        except Exception as exc:
            last_exc = exc
            raw = str(exc).lower()
            code = getattr(exc, "code", None)
            is_transient_or_model = (
                code in (429, 503, 404)
                or "503" in raw
                or "unavailable" in raw
                or "high demand" in raw
                or "429" in raw
                or "resource_exhausted" in raw
                or "404" in raw
                or "not_found" in raw
            )
            if not is_transient_or_model:
                raise
    assert last_exc is not None
    raise last_exc


def _get_client() -> genai.Client:
    settings = get_settings()
    if not settings.GEMINI_API_KEY:
        raise HTTPException(
            status_code=503,
            detail="GEMINI_API_KEY is not configured in backend/.env.",
        )
    return genai.Client(api_key=settings.GEMINI_API_KEY)


def _clean_json_text(raw_text: str) -> str:
    """Remove markdown code fences and trim any leading/trailing text outside { ... }."""
    text = (raw_text or "").strip()
    # Strip ```json ... ``` or ``` ... ``` wrappers anywhere in response
    text = re.sub(r"```(?:json|JSON)?\s*", "", text)
    text = text.replace("```", "").strip()

    start = text.find("{")
    end = text.rfind("}")
    if start != -1 and end != -1 and end > start:
        return text[start : end + 1].strip()
    if start != -1:
        return text[start:].strip()
    return text


def _parse_json_robust(raw_text: str) -> Optional[Dict[str, Any]]:
    """Parse JSON safely from LLM output using direct load, fence stripping, regex extraction, and cleanup."""
    if not raw_text or not raw_text.strip():
        return None

    candidates = [raw_text.strip(), _clean_json_text(raw_text)]

    # Regex match largest JSON object block
    match = re.search(r"\{[\s\S]*\}", raw_text)
    if match:
        candidates.append(match.group(0).strip())

    for candidate in candidates:
        if not candidate:
            continue
        # Remove trailing commas before } or ]
        repaired = re.sub(r",\s*([}\]])", r"\1", candidate)
        for attempt in (candidate, repaired):
            try:
                parsed = json.loads(attempt, strict=False)
                if isinstance(parsed, dict):
                    return parsed
            except json.JSONDecodeError:
                pass

    # Attempt recovery for slightly truncated JSON ending mid-string/object
    cleaned = _clean_json_text(raw_text)
    if cleaned.startswith("{") and not cleaned.endswith("}"):
        for suffix in ['"}', '"]}', ']}', "}"]:
            try:
                parsed = json.loads(
                    re.sub(r",\s*([}\]])", r"\1", cleaned + suffix),
                    strict=False,
                )
                if isinstance(parsed, dict):
                    return parsed
            except json.JSONDecodeError:
                continue

    return None


def _estimate_tokens(text: str) -> int:
    if not text:
        return 0
    return max(1, math.ceil(len(text) / 4))


def _handle_gemini_error(exc: Exception, model_name: str, context: str) -> HTTPException:
    """Map Gemini API failures into clear, user-friendly HTTP responses."""
    raw = str(exc)
    lower = raw.lower()
    code = getattr(exc, "code", None)

    if code == 429 or "429" in raw or "resource_exhausted" in lower or "quota" in lower or "rate limit" in lower:
        return HTTPException(
            status_code=429,
            detail="Gemini free API rate limit or daily quota reached. Please wait a minute and try again.",
        )
    if code == 404 or "404" in raw or "not_found" in lower or "no longer available" in lower:
        return HTTPException(
            status_code=400,
            detail=(
                f"Gemini model '{model_name}' is unavailable. "
                "Set GEMINI_MODEL=gemini-3.5-flash-lite in backend/.env and restart uvicorn."
            ),
        )
    if code in (401, 403) or "api_key_invalid" in lower or "permission_denied" in lower or "unauthorized" in lower:
        return HTTPException(
            status_code=401,
            detail="Gemini API key is invalid or unauthorized. Please check GEMINI_API_KEY in backend/.env.",
        )
    return HTTPException(
        status_code=503,
        detail=f"AI service is temporarily unavailable during {context}. Please try again.",
    )


def _compact_json(data: Any) -> str:
    return json.dumps(data, ensure_ascii=False, separators=(",", ":"), default=str)


def _coerce_str_list(val: Any) -> List[str]:
    if isinstance(val, list):
        return [str(x).strip() for x in val if x is not None and str(x).strip()]
    if isinstance(val, str) and val.strip():
        return [val.strip()]
    return []


def analyze_case_with_gemini(payload: AnalyzeCaseRequest) -> AnalyzeCaseResponse:
    """Analyze a consumer dispute case with minimal tokens and resilient JSON handling."""
    settings = get_settings()
    client = _get_client()

    ev_lines: List[str] = []
    for idx, ev in enumerate(payload.evidences[:10], start=1):
        entry = f"{idx}. {ev.file_name} ({ev.file_type})"
        if ev.extracted_text:
            entry += f": {ev.extracted_text[:400]}"
        ev_lines.append(entry)
    evidence_block = "\n".join(ev_lines) if ev_lines else "None"

    prompt = (
        f"Analyze this Indian consumer dispute in {payload.language}. "
        "Return ONLY valid JSON, no markdown, no explanation. "
        "RULES: Use ONLY facts below; NEVER invent dates, order IDs, or seller replies. "
        "Flag missing Delivery Date/Proof, Purchase Invoice, Seller Chat/Email Proof, or Defect Photos/Video in missing_evidence and ask for them in missing_questions. "
        "Recommend escalation channel: Seller, Consumer Helpline, or Consumer Forum (Consumer Protection Act 2019).\n"
        f"Case: product={payload.product_name} | amount_inr={payload.amount} | purchase_date={payload.purchase_date} | "
        f"seller={payload.seller} | delivery_date={payload.delivery_date or 'MISSING'} | "
        f"damage_reported={payload.damage_reported_date or 'MISSING'} | "
        f"seller_response={payload.seller_response or 'MISSING'} | "
        f"requested_resolution={payload.requested_resolution or 'MISSING'}\n"
        f"Problem: {payload.problem[:1200]}\n"
        f"Evidence:\n{evidence_block}\n"
        'JSON format: {"product":"","purchase_amount":"","problem":"","seller_response":"",'
        '"requested_resolution":"","missing_evidence":[],"missing_questions":[],'
        '"escalation_recommendation":{"channel":"Seller","reason":"","next_step":""},'
        '"summary_notes":""}'
    )

    try:
        response, _used_model = _generate_with_fallback(
            client=client,
            primary_model=settings.GEMINI_MODEL,
            contents=prompt,
            config=types.GenerateContentConfig(
                temperature=0.2,
                max_output_tokens=900,
                response_mime_type="application/json",
            ),
        )
        raw_text = response.text or ""
        parsed = _parse_json_robust(raw_text) or {}

        raw_esc = parsed.get("escalation_recommendation")
        esc_dict = raw_esc if isinstance(raw_esc, dict) else {}
        channel = str(esc_dict.get("channel") or "Seller").strip()
        if channel not in VALID_CHANNELS:
            channel = "Seller"

        escalation = EscalationRecommendation(
            channel=channel,  # type: ignore[arg-type]
            reason=str(
                esc_dict.get("reason")
                or "Start with formal written communication to the seller before escalating."
            ),
            next_step=str(
                esc_dict.get("next_step")
                or "Share verified evidence and request formal resolution within 7 days."
            ),
        )

        return AnalyzeCaseResponse(
            product=str(parsed.get("product") or payload.product_name),
            purchase_amount=str(parsed.get("purchase_amount") or f"Rs. {payload.amount}"),
            problem=str(parsed.get("problem") or payload.problem),
            seller_response=str(
                parsed.get("seller_response")
                or payload.seller_response
                or "Not provided yet — awaiting seller response or proof"
            ),
            requested_resolution=str(
                parsed.get("requested_resolution")
                or payload.requested_resolution
                or "Full refund or replacement"
            ),
            missing_evidence=_coerce_str_list(parsed.get("missing_evidence")),
            missing_questions=_coerce_str_list(parsed.get("missing_questions")),
            escalation_recommendation=escalation,
            summary_notes=str(parsed.get("summary_notes") or ""),
        )
    except HTTPException:
        raise
    except Exception as exc:
        raise _handle_gemini_error(exc, settings.GEMINI_MODEL, "case analysis") from exc


def chat_with_gemini(payload: ChatRequest) -> ChatResponse:
    """Run multi-turn chat with windowed history, minimal prompt overhead, and token/cost metrics."""
    settings = get_settings()
    client = _get_client()

    system_parts: List[str] = []
    turns: List[types.Content] = []

    non_system = [m for m in payload.messages if m.role != "system"][-MAX_CHAT_HISTORY_TURNS:]
    for msg in payload.messages:
        if msg.role == "system":
            system_parts.append(msg.content)

    for msg in non_system:
        gemini_role = "model" if msg.role == "assistant" else "user"
        turns.append(
            types.Content(
                role=gemini_role,
                parts=[types.Part.from_text(text=msg.content)],
            )
        )

    if not system_parts:
        system_parts.append(DEFAULT_SYSTEM_PROMPT)
    if payload.language:
        system_parts.append(f"Language: {payload.language}. Keep answers concise.")
    if payload.custom_instructions and payload.custom_instructions.strip():
        system_parts.append(f"Custom Instructions: {payload.custom_instructions.strip()[:400]}")
    if payload.case_context:
        compact_ctx = {k: v for k, v in payload.case_context.items() if v not in (None, "", [])}
        if compact_ctx:
            system_parts.append("Verified Case Facts: " + _compact_json(compact_ctx)[:1500])

    if not turns:
        raise HTTPException(status_code=400, detail="At least one user message is required.")

    full_system_instruction = "\n".join(system_parts)

    try:
        response, used_model = _generate_with_fallback(
            client=client,
            primary_model=settings.GEMINI_MODEL,
            contents=turns,
            config=types.GenerateContentConfig(
                system_instruction=full_system_instruction,
                temperature=payload.temperature,
                max_output_tokens=payload.max_tokens,
            ),
        )

        reply_text = (response.text or "").strip()
        if not reply_text:
            reply_text = "I could not generate a response. Please share more verified case details."

        usage = getattr(response, "usage_metadata", None)
        prompt_tokens = getattr(usage, "prompt_token_count", None)
        completion_tokens = getattr(usage, "candidates_token_count", None)
        total_tokens = getattr(usage, "total_token_count", None)

        if prompt_tokens is None:
            prompt_tokens = _estimate_tokens(full_system_instruction) + sum(
                _estimate_tokens(m.content) for m in non_system
            )
        if completion_tokens is None:
            completion_tokens = _estimate_tokens(reply_text)
        if total_tokens is None:
            total_tokens = prompt_tokens + completion_tokens

        cost_usd = (
            (prompt_tokens / 1_000_000.0) * INPUT_COST_PER_M
            + (completion_tokens / 1_000_000.0) * OUTPUT_COST_PER_M
        )
        cost_inr = cost_usd * settings.USD_TO_INR_RATE

        return ChatResponse(
            reply=reply_text,
            prompt_tokens=int(prompt_tokens),
            completion_tokens=int(completion_tokens),
            total_tokens=int(total_tokens),
            cost_usd=round(cost_usd, 6),
            cost_inr=round(cost_inr, 4),
            model=used_model,
        )
    except HTTPException:
        raise
    except Exception as exc:
        raise _handle_gemini_error(exc, settings.GEMINI_MODEL, "chat") from exc


def generate_complaint_with_gemini(
    payload: GenerateComplaintRequest,
) -> GenerateComplaintResponse:
    """Generate a concise, verified complaint email, refund request, or follow-up message."""
    settings = get_settings()
    client = _get_client()

    type_labels = {
        "complaint_email": "Formal Consumer Complaint Email (Consumer Protection Act 2019)",
        "refund_request": "Direct Refund / Replacement Request to Seller & Grievance Officer",
        "followup_message": "Firm Escalation Follow-up (NCH 1915 / Consumer Forum next step)",
    }

    raw_case = dict(payload.case_data or {})
    trimmed_case: Dict[str, Any] = {}
    for k, v in raw_case.items():
        if v in (None, "", []):
            continue
        if k == "evidences" and isinstance(v, list):
            trimmed_case[k] = [
                {
                    "file_name": e.get("file_name"),
                    "file_type": e.get("file_type"),
                    "sha256": (e.get("file_hash") or "")[:12],
                }
                for e in v[:8]
                if isinstance(e, dict)
            ]
        else:
            trimmed_case[k] = v

    case_json = _compact_json(trimmed_case)[:2500]
    custom_note = (
        f" Instructions: {payload.custom_instructions.strip()[:300]}."
        if payload.custom_instructions and payload.custom_instructions.strip()
        else ""
    )

    prompt = (
        f"Draft a {type_labels[payload.type]} in {payload.language}.{custom_note} "
        "Return ONLY valid JSON, no markdown, no explanation. "
        "Use ONLY facts in Case JSON; never invent order IDs or dates (use [Order ID] placeholder if absent). "
        "Mention attached verified evidence filenames if present.\n"
        f"Case JSON: {case_json}\n"
        f'JSON format: {{"subject":"","draft":"","draft_type":"{payload.type}",'
        '"escalation_channel":"Seller","facts_used":[]}}'
    )

    try:
        response, _used_model = _generate_with_fallback(
            client=client,
            primary_model=settings.GEMINI_MODEL,
            contents=prompt,
            config=types.GenerateContentConfig(
                temperature=0.25,
                max_output_tokens=1200,
                response_mime_type="application/json",
            ),
        )
        raw_text = (response.text or "").strip()
        parsed = _parse_json_robust(raw_text)

        product = str(trimmed_case.get("product_name") or "Product")
        seller = str(trimmed_case.get("seller") or "Seller")
        default_subject = f"Consumer Grievance & Resolution Request: {product} ({seller})"

        if parsed:
            draft_text = str(parsed.get("draft") or "").strip()
            if not draft_text:
                draft_text = re.sub(r"```(?:json|JSON)?\s*", "", raw_text).replace("```", "").strip()
            return GenerateComplaintResponse(
                subject=str(parsed.get("subject") or default_subject),
                draft=draft_text,
                draft_type=payload.type,
                escalation_channel=str(parsed.get("escalation_channel") or "Seller"),
                facts_used=_coerce_str_list(parsed.get("facts_used")),
            )

        # Fallback: if model returned plain text instead of JSON, never fail with malformed JSON
        fallback_text = re.sub(r"```(?:json|JSON)?\s*", "", raw_text).replace("```", "").strip()
        if not fallback_text:
            raise HTTPException(
                status_code=503,
                detail="AI returned an empty draft. Please try again.",
            )

        return GenerateComplaintResponse(
            subject=default_subject,
            draft=fallback_text,
            draft_type=payload.type,
            escalation_channel="Seller",
            facts_used=[
                f"{k}: {v}"
                for k, v in trimmed_case.items()
                if k in ("product_name", "amount", "seller", "purchase_date")
            ],
        )
    except HTTPException:
        raise
    except Exception as exc:
        raise _handle_gemini_error(exc, settings.GEMINI_MODEL, "complaint generation") from exc
