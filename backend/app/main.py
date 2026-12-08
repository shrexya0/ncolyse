from contextlib import asynccontextmanager

from fastapi import FastAPI, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy.exc import SQLAlchemyError
from starlette.middleware.sessions import SessionMiddleware

from app.api.v1.endpoints.auth import router as auth_router
from app.api.v1.endpoints.health import router as health_router
from app.api.v1.endpoints.tasks import router as tasks_router
from app.core.config import get_settings, verify_environment
from app.db.database import init_db

settings = get_settings()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """Verify environment configuration and initialize SQLite tables on startup."""
    verify_environment()
    init_db()
    yield


app = FastAPI(
    title=f"{settings.APP_NAME} API",
    version=settings.APP_VERSION,
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

if settings.SESSION_SECRET_KEY:
    if len(settings.SESSION_SECRET_KEY) < 32:
        raise RuntimeError("SESSION_SECRET_KEY must be at least 32 characters.")
    app.add_middleware(
        SessionMiddleware,
        secret_key=settings.SESSION_SECRET_KEY,
        session_cookie="ncolyse_session",
        max_age=8 * 60 * 60,
        same_site="lax",
        https_only=settings.AUTH_COOKIE_SECURE,
    )


@app.exception_handler(SQLAlchemyError)
async def sqlalchemy_exception_handler(_request: Request, _exc: SQLAlchemyError):
    """Return structured 500 error for unexpected database failures."""
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={"detail": "A database error occurred while processing the request."},
    )


@app.get("/", tags=["Root"])
async def read_root() -> dict[str, str]:
    """Return basic API status."""
    current = get_settings()
    return {
        "message": f"Welcome to {current.APP_NAME} API",
        "status": "running",
    }


app.include_router(health_router, prefix="/api")
app.include_router(auth_router, prefix="/api/v1/auth")
app.include_router(tasks_router, prefix="/api/v1/tasks", tags=["Tasks"])
