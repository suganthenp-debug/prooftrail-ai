from typing import Any, Dict, List, Optional
from fastapi import FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from config import get_settings
from schemas import (
    AnalyzeCaseRequest,
    AnalyzeCaseResponse,
    CaseCreateRequest,
    ChatRequest,
    ChatResponse,
    GenerateComplaintRequest,
    GenerateComplaintResponse,
)
from services.gemini_service import (
    analyze_case_with_gemini,
    chat_with_gemini,
    generate_complaint_with_gemini,
)
from services.supabase_service import (
    create_user_case,
    get_user_case,
    list_user_cases,
    verify_user_from_header,
)

startup_settings = get_settings()

app = FastAPI(
    title="ProofTrail AI API",
    description="Consumer Protection Evidence Intelligence & AI Resolution Backend",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=startup_settings.ALLOWED_ORIGINS,
    allow_origin_regex=r"https://.*\.vercel\.app",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
def root() -> Dict[str, str]:
    return {
        "service": "ProofTrail AI API",
        "tagline": "Every problem has proof. Every proof deserves a solution.",
        "docs": "/docs",
    }


@app.get("/health")
def health_check() -> Dict[str, Any]:
    current = get_settings()
    return {
        "status": "ok",
        "gemini_configured": bool(current.GEMINI_API_KEY),
        "supabase_configured": bool(
            current.SUPABASE_URL
            and (current.SUPABASE_SERVICE_ROLE_KEY or current.SUPABASE_ANON_KEY)
        ),
        "model": current.GEMINI_MODEL,
    }


@app.post("/api/analyze-case", response_model=AnalyzeCaseResponse)
def analyze_case(payload: AnalyzeCaseRequest) -> AnalyzeCaseResponse:
    try:
        return analyze_case_with_gemini(payload)
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(
            status_code=500, detail=f"Unexpected analysis error: {str(exc)}"
        ) from exc


@app.post("/api/chat", response_model=ChatResponse)
def chat(payload: ChatRequest) -> ChatResponse:
    try:
        return chat_with_gemini(payload)
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(
            status_code=500, detail=f"Unexpected chat error: {str(exc)}"
        ) from exc


@app.post("/api/generate-complaint", response_model=GenerateComplaintResponse)
def generate_complaint(payload: GenerateComplaintRequest) -> GenerateComplaintResponse:
    try:
        return generate_complaint_with_gemini(payload)
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(
            status_code=500, detail=f"Unexpected complaint generation error: {str(exc)}"
        ) from exc


@app.get("/api/cases")
def get_cases(
    authorization: Optional[str] = Header(default=None),
) -> Dict[str, List[Dict[str, Any]]]:
    user = verify_user_from_header(authorization)
    cases = list_user_cases(user["id"])
    return {"cases": cases}


@app.post("/api/cases", status_code=201)
def post_case(
    payload: CaseCreateRequest,
    authorization: Optional[str] = Header(default=None),
) -> Dict[str, Any]:
    user = verify_user_from_header(authorization)
    created = create_user_case(user["id"], user["email"], payload)
    return {"case": created}


@app.get("/api/cases/{case_id}")
def get_case_by_id(
    case_id: str,
    authorization: Optional[str] = Header(default=None),
) -> Dict[str, Any]:
    user = verify_user_from_header(authorization)
    case_data = get_user_case(user["id"], case_id)
    return {"case": case_data}


if __name__ == "__main__":
    import os
    import uvicorn

    port = int(os.getenv("PORT", "8000"))
    uvicorn.run("main:app", host="0.0.0.0", port=port)
