from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.schemas.task import (
    TaskCategory,
    TaskCreate,
    TaskDeleteResponse,
    TaskPriority,
    TaskResponse,
    TaskStatus,
    TaskUpdate,
)
from app.services import task_service
from app.services.gemini_service import GeminiServiceError

router = APIRouter()


def _get_existing_task_or_404(db: Session, task_id: int):
    task = task_service.get_task_by_id(db, task_id)
    if task is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Task with id {task_id} not found.",
        )
    return task


@router.post(
    "",
    response_model=TaskResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a natural-language task with Gemini AI analysis and global ordering",
)
def create_task(
    payload: TaskCreate,
    db: Session = Depends(get_db),
) -> TaskResponse:
    """Analyze a new task, compare it globally against pending tasks, and persist to SQLite."""
    try:
        task = task_service.create_task(db, payload)
    except GeminiServiceError as exc:
        raise HTTPException(
            status_code=exc.status_code,
            detail=str(exc),
        ) from exc
    return TaskResponse.model_validate(task)


@router.post(
    "/prioritize",
    response_model=list[TaskResponse],
    status_code=status.HTTP_200_OK,
    summary="Globally re-prioritize and order all pending tasks via Gemini AI",
)
def reprioritize_tasks(
    db: Session = Depends(get_db),
) -> list[TaskResponse]:
    """Compare all pending tasks globally via Gemini AI and return the ordered task list."""
    try:
        ordered = task_service.reprioritize_pending_tasks(db)
    except GeminiServiceError as exc:
        raise HTTPException(
            status_code=exc.status_code,
            detail=str(exc),
        ) from exc
    return [TaskResponse.model_validate(t) for t in ordered]


@router.get(
    "",
    response_model=list[TaskResponse],
    status_code=status.HTTP_200_OK,
    summary="Retrieve all tasks in AI-recommended execution order",
)
def list_tasks(
    category: TaskCategory | None = Query(default=None),
    priority: TaskPriority | None = Query(default=None),
    status_filter: TaskStatus | None = Query(default=None, alias="status"),
    db: Session = Depends(get_db),
) -> list[TaskResponse]:
    """Return all tasks ordered by AI execution rank, optionally filtered."""
    tasks = task_service.get_tasks(
        db,
        category=category,
        priority=priority,
        status=status_filter,
    )
    return [TaskResponse.model_validate(t) for t in tasks]


@router.get(
    "/{task_id}",
    response_model=TaskResponse,
    status_code=status.HTTP_200_OK,
    summary="Retrieve a task by ID",
)
def get_task(
    task_id: int,
    db: Session = Depends(get_db),
) -> TaskResponse:
    """Return a single task by its integer ID."""
    task = _get_existing_task_or_404(db, task_id)
    return TaskResponse.model_validate(task)


@router.put(
    "/{task_id}",
    response_model=TaskResponse,
    status_code=status.HTTP_200_OK,
    summary="Update a task",
)
def update_task(
    task_id: int,
    payload: TaskUpdate,
    db: Session = Depends(get_db),
) -> TaskResponse:
    """Update a task; triggers Gemini re-evaluation and global reordering on text changes."""
    task = _get_existing_task_or_404(db, task_id)
    try:
        updated = task_service.update_task(db, task, payload)
    except GeminiServiceError as exc:
        raise HTTPException(
            status_code=exc.status_code,
            detail=str(exc),
        ) from exc
    return TaskResponse.model_validate(updated)


@router.delete(
    "/{task_id}",
    response_model=TaskDeleteResponse,
    status_code=status.HTTP_200_OK,
    summary="Delete a task permanently",
)
def delete_task(
    task_id: int,
    db: Session = Depends(get_db),
) -> TaskDeleteResponse:
    """Permanently delete a task by ID."""
    task = _get_existing_task_or_404(db, task_id)
    task_service.delete_task(db, task)
    return TaskDeleteResponse(
        message="Task deleted successfully.",
        id=task_id,
    )
