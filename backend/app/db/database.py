from collections.abc import Generator
from pathlib import Path

from sqlalchemy import create_engine, text
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.core.config import get_settings

BACKEND_DIR = Path(__file__).resolve().parents[2]


def _resolve_database_url(raw_url: str) -> str:
    """Resolve relative SQLite paths relative to the backend directory."""
    if raw_url.startswith("sqlite:///./"):
        relative_part = raw_url.removeprefix("sqlite:///./")
        target_path = (BACKEND_DIR / relative_part).resolve()
        target_path.parent.mkdir(parents=True, exist_ok=True)
        return f"sqlite:///{target_path.as_posix()}"

    if raw_url.startswith("sqlite:///") and raw_url != "sqlite:///:memory:":
        file_part = raw_url.removeprefix("sqlite:///")
        Path(file_part).parent.mkdir(parents=True, exist_ok=True)

    return raw_url


settings = get_settings()
SQLALCHEMY_DATABASE_URL = _resolve_database_url(settings.DATABASE_URL)

connect_args = (
    {"check_same_thread": False}
    if SQLALCHEMY_DATABASE_URL.startswith("sqlite")
    else {}
)

engine = create_engine(SQLALCHEMY_DATABASE_URL, connect_args=connect_args)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


class Base(DeclarativeBase):
    """Base declarative class for SQLAlchemy ORM models."""


def get_db() -> Generator[Session, None, None]:
    """Yield a scoped database session and close it after the request."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def _ensure_sqlite_columns() -> None:
    """Add new Task columns on existing SQLite databases without losing data."""
    if not SQLALCHEMY_DATABASE_URL.startswith("sqlite"):
        return

    expected_columns = {
        "priority_reason": "TEXT",
        "suggested_due_date": "DATETIME",
        "suggested_schedule_block": "VARCHAR(30)",
        "schedule_confidence": "VARCHAR(20) DEFAULT 'suggested'",
        "estimated_duration": "VARCHAR(50)",
        "ai_order": "INTEGER",
        "requires_immediate_attention": "BOOLEAN DEFAULT 0",
        "clarification_question": "TEXT",
        "owner_id": "INTEGER REFERENCES users(id) ON DELETE CASCADE",
    }

    with engine.begin() as conn:
        rows = conn.execute(text("PRAGMA table_info(tasks)")).fetchall()
        existing = {row[1] for row in rows}
        for col_name, col_type in expected_columns.items():
            if col_name not in existing:
                conn.execute(
                    text(f"ALTER TABLE tasks ADD COLUMN {col_name} {col_type}")
                )


def init_db() -> None:
    """Import ORM models, create tables, and migrate missing SQLite columns."""
    import app.models.user  # noqa: F401
    import app.models.task  # noqa: F401

    Base.metadata.create_all(bind=engine)
    _ensure_sqlite_columns()
