from datetime import datetime, timezone

from sqlalchemy import Boolean, DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.db.database import Base


def _utc_now() -> datetime:
    """Return current timezone-aware UTC timestamp."""
    return datetime.now(timezone.utc)


class Task(Base):
    """SQLAlchemy ORM model separating user input from Gemini AI-generated metadata."""

    __tablename__ = "tasks"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    owner_id: Mapped[int | None] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), nullable=True, index=True
    )

    # User-entered fields
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    status: Mapped[str] = mapped_column(
        String(50), nullable=False, default="Pending", index=True
    )

    # AI-generated metadata
    category: Mapped[str] = mapped_column(
        String(50), nullable=False, default="Work", index=True
    )
    priority: Mapped[str] = mapped_column(
        String(50), nullable=False, index=True
    )
    priority_reason: Mapped[str | None] = mapped_column(Text, nullable=True)
    suggested_due_date: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    suggested_schedule_block: Mapped[str | None] = mapped_column(
        String(30), nullable=True
    )
    schedule_confidence: Mapped[str] = mapped_column(
        String(20), nullable=False, default="suggested"
    )
    estimated_duration: Mapped[str | None] = mapped_column(
        String(50), nullable=True
    )
    ai_order: Mapped[int | None] = mapped_column(
        Integer, nullable=True, index=True
    )
    requires_immediate_attention: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False
    )
    clarification_question: Mapped[str | None] = mapped_column(
        Text, nullable=True
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=_utc_now
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=_utc_now,
        onupdate=_utc_now,
    )
