from datetime import datetime
from enum import Enum

from pydantic import BaseModel, ConfigDict, Field, field_validator


class TaskCategory(str, Enum):
    WORK = "Work"
    PERSONAL = "Personal"
    HEALTH = "Health"
    FAMILY = "Family"


class TaskPriority(str, Enum):
    CRITICAL = "Critical"
    HIGH = "High"
    MEDIUM = "Medium"
    LOW = "Low"


class TaskStatus(str, Enum):
    PENDING = "Pending"
    IN_PROGRESS = "In Progress"
    COMPLETED = "Completed"


class ScheduleBlock(str, Enum):
    MORNING = "morning"
    AFTERNOON = "afternoon"
    EVENING = "evening"
    FLEXIBLE = "flexible"
    UNSCHEDULED = "unscheduled"


class ScheduleConfidence(str, Enum):
    CONFIRMED = "confirmed"
    SUGGESTED = "suggested"
    UNCERTAIN = "uncertain"


def _validate_non_blank_title(value: str | None) -> str | None:
    if value is None:
        return None
    stripped = value.strip()
    if not stripped:
        raise ValueError("Task description/title cannot be empty or whitespace only.")
    return stripped


class TaskCreate(BaseModel):
    """Natural-language task creation input. All AI metadata is generated server-side."""

    model_config = ConfigDict(extra="forbid")

    title: str = Field(..., min_length=1, max_length=255)
    description: str | None = Field(default=None, max_length=2000)

    @field_validator("title")
    @classmethod
    def validate_title(cls, v: str) -> str:
        validated = _validate_non_blank_title(v)
        assert validated is not None
        return validated


class TaskUpdate(BaseModel):
    """Task update input. AI-generated metadata cannot be overridden by clients."""

    model_config = ConfigDict(extra="forbid")

    title: str | None = Field(default=None, min_length=1, max_length=255)
    description: str | None = Field(default=None, max_length=2000)
    status: TaskStatus | None = None

    @field_validator("title")
    @classmethod
    def validate_title(cls, v: str | None) -> str | None:
        return _validate_non_blank_title(v)


class TaskResponse(BaseModel):
    """Full task response containing user input and Gemini AI-generated metadata."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    description: str | None = None
    status: TaskStatus
    category: TaskCategory
    priority: TaskPriority
    priority_reason: str | None = None
    suggested_due_date: datetime | None = None
    suggested_schedule_block: ScheduleBlock | None = None
    schedule_confidence: ScheduleConfidence = ScheduleConfidence.SUGGESTED
    estimated_duration: str | None = None
    ai_order: int | None = None
    requires_immediate_attention: bool = False
    clarification_question: str | None = None
    created_at: datetime
    updated_at: datetime


class TaskDeleteResponse(BaseModel):
    """Schema returned after permanently deleting a task."""

    message: str
    id: int
