import logging
import os
from pathlib import Path
from typing import Any

from dotenv import dotenv_values, load_dotenv
from pydantic_settings import BaseSettings, SettingsConfigDict

logger = logging.getLogger("prioritask.config")

BACKEND_DIR = Path(__file__).resolve().parents[2]
ENV_FILE = BACKEND_DIR / ".env"

_last_env_mtime_ns: int | None = None


class Settings(BaseSettings):
    """Application configuration loaded from backend/.env and environment variables."""

    APP_NAME: str = "Prioritask"
    APP_VERSION: str = "1.0.0"
    DEBUG: bool = True
    DATABASE_URL: str = "sqlite:///./data/prioritask.db"
    GEMINI_API_KEY: str = ""
    GEMINI_MODEL: str = "gemini-3.5-flash-lite"
    GOOGLE_OAUTH_CLIENT_ID: str = ""
    GOOGLE_OAUTH_CLIENT_SECRET: str = ""
    GOOGLE_OAUTH_REDIRECT_URI: str = ""
    SESSION_SECRET_KEY: str = ""
    AUTH_COOKIE_SECURE: bool = True
    FRONTEND_BASE_URL: str = "http://localhost:5173"

    model_config = SettingsConfigDict(
        env_file=str(ENV_FILE),
        env_file_encoding="utf-8",
        extra="ignore",
    )


def _sync_dotenv_if_changed() -> None:
    """Reload backend/.env when present and modified so configuration never goes stale."""
    global _last_env_mtime_ns

    if not ENV_FILE.is_file():
        return

    current_mtime = ENV_FILE.stat().st_mtime_ns
    if _last_env_mtime_ns != current_mtime:
        # Remove empty shell placeholders so backend/.env values take effect cleanly.
        if os.environ.get("GEMINI_API_KEY", None) == "":
            os.environ.pop("GEMINI_API_KEY", None)
        load_dotenv(dotenv_path=ENV_FILE, override=True)
        _last_env_mtime_ns = current_mtime


def get_settings() -> Settings:
    """Return an up-to-date application settings instance without stale caching."""
    _sync_dotenv_if_changed()
    return Settings()


def verify_environment() -> dict[str, Any]:
    """Safely verify .env presence and GEMINI_API_KEY formatting without logging secrets."""
    env_exists = ENV_FILE.is_file()
    raw_value: str | None = None

    if env_exists:
        raw_lines = ENV_FILE.read_text(encoding="utf-8").splitlines()
        for line in raw_lines:
            stripped_line = line.strip()
            if not stripped_line or stripped_line.startswith("#"):
                continue
            if stripped_line.startswith("GEMINI_API_KEY="):
                raw_value = stripped_line.split("=", 1)[1]
                break

    has_quotes_or_whitespace = False
    if raw_value is not None:
        trimmed = raw_value.strip()
        has_quotes_or_whitespace = (
            raw_value != trimmed
            or trimmed.startswith(('"', "'"))
            or trimmed.endswith(('"', "'"))
        )

    settings = get_settings()
    parsed_dotenv = dotenv_values(ENV_FILE) if env_exists else {}
    dotenv_key = (parsed_dotenv.get("GEMINI_API_KEY") or "").strip()
    loaded_key = (settings.GEMINI_API_KEY or "").strip()

    diagnostics = {
        "env_file_exists": env_exists,
        "env_file_path": str(ENV_FILE),
        "dotenv_has_gemini_key": bool(dotenv_key),
        "gemini_key_loaded": bool(loaded_key),
        "gemini_key_length": len(loaded_key),
        "has_surrounding_quotes_or_whitespace": has_quotes_or_whitespace,
        "gemini_model": settings.GEMINI_MODEL,
    }

    if not loaded_key and not env_exists:
        logger.warning("Environment file not found at %s", ENV_FILE)
    elif not loaded_key:
        logger.warning("GEMINI_API_KEY is empty or missing in %s", ENV_FILE)
    elif has_quotes_or_whitespace:
        logger.warning(
            "GEMINI_API_KEY in %s has surrounding quotes or extra whitespace; loaded length=%d",
            ENV_FILE,
            len(loaded_key),
        )
    elif env_exists:
        logger.info(
            "Environment verified from %s (GEMINI_API_KEY loaded, length=%d, model=%s)",
            ENV_FILE,
            len(loaded_key),
            settings.GEMINI_MODEL,
        )
    else:
        logger.info(
            "Environment verified from process environment "
            "(GEMINI_API_KEY loaded, length=%d, model=%s)",
            len(loaded_key),
            settings.GEMINI_MODEL,
        )

    return diagnostics
