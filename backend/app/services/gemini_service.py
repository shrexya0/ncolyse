import json
from datetime import datetime, timezone
from typing import Any

import httpcore2
import httpx2
from google import genai
from google.genai import errors as genai_errors
from google.genai import types
from pydantic import BaseModel, Field, ValidationError, field_validator

from app.core.config import get_settings
from app.schemas.task import (
    ScheduleBlock,
    ScheduleConfidence,
    TaskCategory,
    TaskPriority,
)


class GeminiServiceError(Exception):
    """Raised when Gemini AI task analysis or global prioritization fails."""

    def __init__(
        self,
        message: str,
        *,
        error_type: str = "gemini_error",
        status_code: int = 503,
    ) -> None:
        super().__init__(message)
        self.error_type = error_type
        self.status_code = status_code


def _parse_optional_datetime(value: Any) -> datetime | None:
    """Parse ISO-8601 datetime or YYYY-MM-DD strings returned by Gemini."""
    if value is None:
        return None
    if isinstance(value, datetime):
        return value if value.tzinfo else value.replace(tzinfo=timezone.utc)
    if isinstance(value, str):
        cleaned = value.strip()
        if not cleaned or cleaned.lower() in {"none", "null", "n/a", "unknown"}:
            return None
        if len(cleaned) == 10 and cleaned[4] == "-" and cleaned[7] == "-":
            local_tz = datetime.now().astimezone().tzinfo
            parsed = datetime.fromisoformat(f"{cleaned}T18:00:00")
            return parsed.replace(tzinfo=local_tz)
        parsed = datetime.fromisoformat(cleaned.replace("Z", "+00:00"))
        if parsed.tzinfo is None:
            local_tz = datetime.now().astimezone().tzinfo
            return parsed.replace(tzinfo=local_tz)
        return parsed
    raise ValueError("Invalid datetime value from Gemini.")


class SingleTaskAnalysis(BaseModel):
    """Structured AI analysis for a single new or updated task."""

    category: TaskCategory
    priority: TaskPriority
    priority_reason: str = Field(..., min_length=5, max_length=500)
    suggested_due_date: datetime | None = None
    suggested_schedule_block: ScheduleBlock = ScheduleBlock.UNSCHEDULED
    schedule_confidence: ScheduleConfidence = ScheduleConfidence.SUGGESTED
    estimated_duration: str = Field(..., min_length=2, max_length=50)
    requires_immediate_attention: bool = False
    clarification_question: str | None = Field(default=None, max_length=300)

    @field_validator("suggested_due_date", mode="before")
    @classmethod
    def parse_due_date(cls, v: Any) -> datetime | None:
        return _parse_optional_datetime(v)

    @field_validator("clarification_question", mode="before")
    @classmethod
    def clean_clarification(cls, v: Any) -> str | None:
        if v is None:
            return None
        cleaned = str(v).strip()
        if not cleaned or cleaned.lower() in {"none", "null", "n/a"}:
            return None
        return cleaned


class GlobalTaskRankingItem(BaseModel):
    """Single task entry returned by Gemini global comparison."""

    task_id: int
    ai_order: int = Field(..., ge=1)
    category: TaskCategory
    priority: TaskPriority
    priority_reason: str = Field(..., min_length=5, max_length=500)
    suggested_due_date: datetime | None = None
    suggested_schedule_block: ScheduleBlock = ScheduleBlock.UNSCHEDULED
    schedule_confidence: ScheduleConfidence = ScheduleConfidence.SUGGESTED
    estimated_duration: str = Field(..., min_length=2, max_length=50)
    requires_immediate_attention: bool = False
    clarification_question: str | None = Field(default=None, max_length=300)

    @field_validator("suggested_due_date", mode="before")
    @classmethod
    def parse_due_date(cls, v: Any) -> datetime | None:
        return _parse_optional_datetime(v)

    @field_validator("clarification_question", mode="before")
    @classmethod
    def clean_clarification(cls, v: Any) -> str | None:
        if v is None:
            return None
        cleaned = str(v).strip()
        if not cleaned or cleaned.lower() in {"none", "null", "n/a"}:
            return None
        return cleaned


class GlobalTaskOrderingResponse(BaseModel):
    """Validated global ranking response across all pending tasks."""

    ordered_tasks: list[GlobalTaskRankingItem]


def _classify_gemini_api_error(
    exc: genai_errors.APIError, model_name: str
) -> GeminiServiceError:
    """Map Google Gen AI SDK APIError into specific diagnostic errors."""
    code = getattr(exc, "code", None)
    status_label = str(getattr(exc, "status", "") or "").upper()
    raw_message = str(getattr(exc, "message", None) or exc)
    lowered = raw_message.lower()

    if (
        code in (401, 403)
        or "UNAUTHENTICATED" in status_label
        or "PERMISSION_DENIED" in status_label
        or "api_key_invalid" in lowered
        or "api key not valid" in lowered
        or "invalid api key" in lowered
    ):
        return GeminiServiceError(
            "Gemini API authentication failed: the configured GEMINI_API_KEY is invalid or lacks permission.",
            error_type="invalid_api_key",
            status_code=502,
        )

    if (
        code == 429
        or "RESOURCE_EXHAUSTED" in status_label
        or "quota" in lowered
        or "rate limit" in lowered
    ):
        return GeminiServiceError(
            "Gemini API quota exceeded. Please check your API quota/rate limits and retry shortly.",
            error_type="quota_exceeded",
            status_code=429,
        )

    if (
        code == 404
        or "NOT_FOUND" in status_label
        or "no longer available" in lowered
        or "not found" in lowered
        or ("model" in lowered and "not supported" in lowered)
    ):
        return GeminiServiceError(
            f"Unsupported or unavailable Gemini model '{model_name}': {raw_message}",
            error_type="unsupported_model",
            status_code=502,
        )

    return GeminiServiceError(
        f"Gemini API error ({code or 'unknown'}): {raw_message}",
        error_type="api_error",
        status_code=502,
    )


def _call_gemini_structured(
    *,
    prompt: str,
    system_instruction: str,
    response_schema: type[BaseModel],
) -> BaseModel:
    """Invoke Gemini API with structured JSON output and validate against response_schema."""
    settings = get_settings()
    api_key = (settings.GEMINI_API_KEY or "").strip().strip('"').strip("'")
    if not api_key:
        raise GeminiServiceError(
            "GEMINI_API_KEY is not configured in backend/.env. "
            "Add a valid Gemini API key and retry.",
            error_type="missing_api_key",
            status_code=503,
        )

    try:
        client = genai.Client(api_key=api_key)
        response = client.models.generate_content(
            model=settings.GEMINI_MODEL,
            contents=prompt,
            config=types.GenerateContentConfig(
                system_instruction=system_instruction,
                response_mime_type="application/json",
                response_schema=response_schema,
                temperature=0.2,
            ),
        )
    except genai_errors.APIError as exc:
        raise _classify_gemini_api_error(exc, settings.GEMINI_MODEL) from exc
    except (
        httpx2.ConnectError,
        httpx2.TimeoutException,
        httpx2.NetworkError,
        httpcore2.NetworkError,
        ConnectionError,
        TimeoutError,
        OSError,
    ) as exc:
        raise GeminiServiceError(
            f"Network failure while contacting Gemini API: {exc}",
            error_type="network_error",
            status_code=503,
        ) from exc
    except Exception as exc:
        raise GeminiServiceError(
            f"Unexpected Gemini AI prioritization failure ({type(exc).__name__}): {exc}",
            error_type="unexpected_error",
            status_code=502,
        ) from exc

    raw_text = (getattr(response, "text", None) or "").strip()
    if not raw_text:
        raise GeminiServiceError(
            "Gemini AI returned an empty response.",
            error_type="empty_response",
            status_code=502,
        )

    try:
        parsed_json = json.loads(raw_text)
    except json.JSONDecodeError as exc:
        raise GeminiServiceError(
            "Gemini AI returned invalid JSON output.",
            error_type="invalid_json",
            status_code=502,
        ) from exc

    try:
        return response_schema.model_validate(parsed_json)
    except ValidationError as exc:
        raise GeminiServiceError(
            f"Gemini AI returned invalid structured output: {exc}",
            error_type="invalid_schema",
            status_code=502,
        ) from exc


def _format_existing_tasks_context(existing_tasks: list[Any]) -> str:
    """Format existing pending tasks for contextual comparison."""
    if not existing_tasks:
        return "None (no other pending tasks)."

    lines = []
    for t in existing_tasks:
        due = t.suggested_due_date.isoformat() if t.suggested_due_date else "None"
        lines.append(
            f"- [ID={t.id}] title={t.title!r} | context={t.description or 'None'!r} "
            f"| category={t.category} | priority={t.priority} | order={t.ai_order} "
            f"| suggested_due={due} | block={t.suggested_schedule_block or 'unscheduled'} "
            f"| duration={t.estimated_duration or 'unknown'}"
        )
    return "\n".join(lines)


def suggest_task_schedule(analysis: SingleTaskAnalysis) -> SingleTaskAnalysis:
    """Enforce conservative scheduling rules so uncertain suggestions never look confirmed."""
    if analysis.clarification_question:
        analysis.schedule_confidence = ScheduleConfidence.UNCERTAIN
    elif (
        analysis.suggested_due_date is None
        and analysis.schedule_confidence == ScheduleConfidence.CONFIRMED
    ):
        analysis.schedule_confidence = ScheduleConfidence.SUGGESTED

    return analysis


def analyze_new_task(
    *,
    title: str,
    description: str | None = None,
    existing_pending_tasks: list[Any] | None = None,
) -> SingleTaskAnalysis:
    """Analyze a natural-language task in context of current time and existing pending tasks."""
    now_local = datetime.now().astimezone()
    context_text = (description or "").strip() or "None"
    existing_context = _format_existing_tasks_context(existing_pending_tasks or [])

    prompt = (
        f"Current local date & time: {now_local.isoformat()} ({now_local.strftime('%A, %B %d, %Y %I:%M %p')})\n\n"
        f"New task entered by user: {title}\n"
        f"Optional additional context: {context_text}\n\n"
        f"Existing pending tasks in workspace:\n{existing_context}\n\n"
        "Instructions:\n"
        "1. Infer the best category: Work, Personal, Health, or Family.\n"
        "2. Evaluate urgency, importance, consequences of delay, dependencies, and relative/explicit dates "
        "(e.g., 'today', 'this evening', 'tomorrow', 'next month') against the current local date & time.\n"
        "3. Assign priority: Critical, High, Medium, or Low, plus a concise 1-2 sentence priority_reason.\n"
        "4. Estimate duration concisely (e.g., '15 mins', '1 hour', '45 mins').\n"
        "5. Suggest suggested_due_date (ISO-8601 with timezone offset) ONLY if supported by the task text or context. "
        "If the user gave NO deadline or timeframe, set suggested_due_date to null—never invent fake deadlines.\n"
        "6. Choose suggested_schedule_block: morning, afternoon, evening, flexible, or unscheduled.\n"
        "7. Set schedule_confidence: 'confirmed' only when the task explicitly states a timeframe (like 'today' or 'this evening'), "
        "'suggested' when reasonably inferred, or 'uncertain' when ambiguous.\n"
        "8. Set requires_immediate_attention=true only if it must be handled urgently today/immediately.\n"
        "9. If missing information materially prevents confident scheduling, provide a short clarification_question; otherwise null."
    )

    result = _call_gemini_structured(
        prompt=prompt,
        system_instruction=(
            "You are Prioritask's intelligent personal task manager. "
            "Reason from real-world consequences, urgency, dependencies, and temporal context—never deadlines alone."
        ),
        response_schema=SingleTaskAnalysis,
    )
    assert isinstance(result, SingleTaskAnalysis)
    return suggest_task_schedule(result)


def reevaluate_updated_task(
    *,
    title: str,
    description: str | None = None,
    existing_pending_tasks: list[Any] | None = None,
) -> SingleTaskAnalysis:
    """Re-evaluate a materially updated task's AI metadata and schedule suggestion."""
    return analyze_new_task(
        title=title,
        description=description,
        existing_pending_tasks=existing_pending_tasks,
    )


def compare_and_order_pending_tasks(
    pending_tasks: list[Any],
    *,
    changed_task_id: int | None = None,
) -> list[GlobalTaskRankingItem]:
    """Compare all pending tasks globally and produce a recommended execution order (1..N)."""
    if not pending_tasks:
        return []

    now_local = datetime.now().astimezone()
    task_lines = []
    for t in pending_tasks:
        due = t.suggested_due_date.isoformat() if t.suggested_due_date else "None"
        marker = " [NEW/UPDATED]" if changed_task_id and t.id == changed_task_id else ""
        task_lines.append(
            f"- task_id={t.id}{marker} | title={t.title!r} | context={t.description or 'None'!r} "
            f"| current_category={t.category} | current_priority={t.priority} "
            f"| current_due={due} | current_block={t.suggested_schedule_block or 'unscheduled'} "
            f"| current_confidence={t.schedule_confidence} | current_duration={t.estimated_duration or 'unknown'}"
        )

    prompt = (
        f"Current local date & time: {now_local.isoformat()} ({now_local.strftime('%A, %B %d, %Y %I:%M %p')})\n\n"
        f"All pending tasks ({len(pending_tasks)} total):\n"
        + "\n".join(task_lines)
        + "\n\nInstructions:\n"
        "Compare ALL pending tasks globally against each other and current local date/time.\n"
        "Consider: immediate urgency, real-world consequences of delay, task dependencies, deadlines, and importance.\n"
        "A task with a later deadline can still rank higher if its importance or consequences are severe; "
        "an immediate prerequisite today (e.g., buying a pen for today's exam) ranks above tomorrow's routine errands unless there is an emergency.\n"
        "Avoid changing priorities unnecessarily for unrelated tasks when their relative importance/urgency has not changed.\n"
        "Do NOT invent exact deadlines for tasks with no timeframe—keep suggested_due_date as null when unsupported.\n"
        "Return EVERY pending task_id exactly once in 'ordered_tasks' with sequential ai_order starting at 1 (1, 2, 3, ...), "
        "each with validated category, priority, priority_reason (explaining both its priority and relative execution order), "
        "suggested_due_date, suggested_schedule_block, schedule_confidence, estimated_duration, requires_immediate_attention, and clarification_question."
    )

    response = _call_gemini_structured(
        prompt=prompt,
        system_instruction=(
            "You are Prioritask's global task prioritization engine. "
            "Produce a strict, sensible, well-reasoned execution order across all active tasks."
        ),
        response_schema=GlobalTaskOrderingResponse,
    )
    assert isinstance(response, GlobalTaskOrderingResponse)

    expected_ids = {t.id for t in pending_tasks}
    returned_ids = [item.task_id for item in response.ordered_tasks]
    if len(returned_ids) != len(expected_ids) or set(returned_ids) != expected_ids:
        raise GeminiServiceError(
            "Gemini global prioritization did not cover every pending task consistently.",
            error_type="incomplete_global_order",
            status_code=502,
        )

    sorted_items = sorted(response.ordered_tasks, key=lambda item: item.ai_order)
    for idx, item in enumerate(sorted_items, start=1):
        item.ai_order = idx
        if item.suggested_due_date is None and item.schedule_confidence == ScheduleConfidence.CONFIRMED:
            item.schedule_confidence = ScheduleConfidence.SUGGESTED
        if item.clarification_question and item.schedule_confidence == ScheduleConfidence.CONFIRMED:
            item.schedule_confidence = ScheduleConfidence.UNCERTAIN

    return sorted_items


def generate_recommended_task_order(
    pending_tasks: list[Any],
    *,
    changed_task_id: int | None = None,
) -> list[GlobalTaskRankingItem]:
    """Public entry point to generate a globally ordered task plan across pending tasks."""
    return compare_and_order_pending_tasks(
        pending_tasks,
        changed_task_id=changed_task_id,
    )
