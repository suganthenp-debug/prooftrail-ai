import os
from pathlib import Path
from typing import List, Optional, Tuple
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent
ENV_PATH = BASE_DIR / ".env"
DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite"

_cached_mtime: Optional[float] = None
_cached_settings: Optional["Settings"] = None


class Settings:
    """Application configuration loaded from backend/.env."""

    def __init__(self) -> None:
        if ENV_PATH.exists():
            load_dotenv(dotenv_path=ENV_PATH, override=True)
        else:
            load_dotenv(override=True)

        self.GEMINI_API_KEY: str = os.getenv("GEMINI_API_KEY", "").strip()
        self.GEMINI_MODEL: str = (
            os.getenv("GEMINI_MODEL", DEFAULT_GEMINI_MODEL).strip() or DEFAULT_GEMINI_MODEL
        )
        self.SUPABASE_URL: str = os.getenv("SUPABASE_URL", "").strip()
        self.SUPABASE_ANON_KEY: str = os.getenv("SUPABASE_ANON_KEY", "").strip()
        self.SUPABASE_SERVICE_ROLE_KEY: str = os.getenv("SUPABASE_SERVICE_ROLE_KEY", "").strip()
        raw_origins = os.getenv("ALLOWED_ORIGINS", "http://localhost:3000")
        self.ALLOWED_ORIGINS: List[str] = [
            origin.strip() for origin in raw_origins.split(",") if origin.strip()
        ]
        try:
            self.USD_TO_INR_RATE: float = float(os.getenv("USD_TO_INR_RATE", "85.5"))
        except ValueError:
            self.USD_TO_INR_RATE = 85.5


def get_settings() -> Settings:
    """Return Settings, automatically refreshing if backend/.env is modified."""
    global _cached_mtime, _cached_settings
    current_mtime: Optional[float] = ENV_PATH.stat().st_mtime if ENV_PATH.exists() else None
    if _cached_settings is None or _cached_mtime != current_mtime:
        _cached_settings = Settings()
        _cached_mtime = current_mtime
    return _cached_settings
