from typing import Any, Dict, List, Optional
from fastapi import HTTPException
from supabase import Client, create_client

from config import get_settings
from schemas import CaseCreateRequest


def _get_supabase_admin() -> Client:
    settings = get_settings()
    key = settings.SUPABASE_SERVICE_ROLE_KEY or settings.SUPABASE_ANON_KEY
    if not settings.SUPABASE_URL or not key:
        raise HTTPException(
            status_code=503,
            detail="Supabase credentials (SUPABASE_URL / key) are not configured on the server.",
        )
    return create_client(settings.SUPABASE_URL, key)


def verify_user_from_header(authorization: Optional[str]) -> Dict[str, Any]:
    """Validate Bearer JWT token via Supabase Auth and return user info."""
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(status_code=401, detail="Missing or invalid Authorization Bearer token.")

    token = authorization.split(" ", 1)[1].strip()
    if not token:
        raise HTTPException(status_code=401, detail="Empty Bearer token.")

    client = _get_supabase_admin()
    try:
        user_resp = client.auth.get_user(token)
        if not user_resp or not user_resp.user:
            raise HTTPException(status_code=401, detail="Invalid or expired Supabase session token.")
        return {
            "id": user_resp.user.id,
            "email": user_resp.user.email or "",
        }
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=401, detail=f"Authentication verification failed: {str(exc)}") from exc


def list_user_cases(user_id: str) -> List[Dict[str, Any]]:
    client = _get_supabase_admin()
    try:
        res = (
            client.table("cases")
            .select("*")
            .eq("user_id", user_id)
            .order("created_at", desc=True)
            .execute()
        )
        return res.data or []
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Failed to fetch cases: {str(exc)}") from exc


def create_user_case(user_id: str, user_email: str, payload: CaseCreateRequest) -> Dict[str, Any]:
    client = _get_supabase_admin()
    try:
        # Ensure user profile row exists in public.users
        client.table("users").upsert(
            {"id": user_id, "email": user_email},
            on_conflict="id",
        ).execute()

        insert_data = {
            "user_id": user_id,
            "product_name": payload.product_name,
            "amount": payload.amount,
            "purchase_date": payload.purchase_date,
            "seller": payload.seller,
            "problem": payload.problem,
            "status": payload.status,
            "delivery_date": payload.delivery_date,
            "damage_reported_date": payload.damage_reported_date,
            "seller_response": payload.seller_response or "",
            "requested_resolution": payload.requested_resolution or "",
        }
        res = client.table("cases").insert(insert_data).execute()
        if not res.data:
            raise HTTPException(status_code=500, detail="Case could not be created.")

        created_case = res.data[0]
        client.table("audit_logs").insert(
            {
                "case_id": created_case["id"],
                "user_id": user_id,
                "action": "CASE_CREATED",
                "details": {"product_name": payload.product_name, "amount": payload.amount},
            }
        ).execute()
        return created_case
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Failed to create case: {str(exc)}") from exc


def get_user_case(user_id: str, case_id: str) -> Dict[str, Any]:
    client = _get_supabase_admin()
    try:
        case_res = (
            client.table("cases")
            .select("*")
            .eq("id", case_id)
            .eq("user_id", user_id)
            .limit(1)
            .execute()
        )
        if not case_res.data:
            raise HTTPException(status_code=404, detail="Case not found.")

        case_row = case_res.data[0]
        evidences_res = (
            client.table("evidences")
            .select("*")
            .eq("case_id", case_id)
            .order("uploaded_at", desc=True)
            .execute()
        )
        followups_res = (
            client.table("followups")
            .select("*")
            .eq("case_id", case_id)
            .order("date", desc=False)
            .execute()
        )
        drafts_res = (
            client.table("complaint_drafts")
            .select("*")
            .eq("case_id", case_id)
            .order("created_at", desc=True)
            .execute()
        )

        return {
            **case_row,
            "evidences": evidences_res.data or [],
            "followups": followups_res.data or [],
            "complaint_drafts": drafts_res.data or [],
        }
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Failed to load case: {str(exc)}") from exc
