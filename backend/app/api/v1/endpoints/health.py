from fastapi import APIRouter

from app.core.config import get_settings

router = APIRouter()


@router.get("/health", tags=["Health"])
async def health_check() -> dict[str, str]:
    """Return service health status."""
    settings = get_settings()
    return {
        "status": "healthy",
        "application": settings.APP_NAME,
    }
