from sqlalchemy import case, select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.models.task import Task
from app.schemas.task import (
    TaskCategory,
    TaskCreate,
    TaskPriority,
    TaskStatus,
    TaskUpdate,
)
from app.services.gemini_service import (
    GlobalTaskRankingItem,
    SingleTaskAnalysis,
    analyze_new_task,
    generate_recommended_task_order,
    reevaluate_updated_task,
)


def _apply_single_analysis(task: Task, analysis: SingleTaskAnalysis) -> None:
    """Apply SingleTaskAnalysis metadata onto an ORM Task instance."""
    task.category = analysis.category.value
    task.priority = analysis.priority.value
    task.priority_reason = analysis.priority_reason.strip()
    task.suggested_due_date = analysis.suggested_due_date
    task.suggested_schedule_block = analysis.suggested_schedule_block.value
    task.schedule_confidence = analysis.schedule_confidence.value
    task.estimated_duration = analysis.estimated_duration.strip()
    task.requires_immediate_attention = analysis.requires_immediate_attention
    task.clarification_question = analysis.clarification_question


def _apply_global_ranking(
    pending_tasks: list[Task],
    ranking: list[GlobalTaskRankingItem],
) -> None:
    """Apply validated global execution order and updated AI metadata to pending tasks."""
    by_id = {t.id: t for t in pending_tasks}
    for item in ranking:
        target = by_id.get(item.task_id)
        if target is None:
            continue
        target.ai_order = item.ai_order
        target.category = item.category.value
        target.priority = item.priority.value
        target.priority_reason = item.priority_reason.strip()
        target.suggested_due_date = item.suggested_due_date
        target.suggested_schedule_block = item.suggested_schedule_block.value
        target.schedule_confidence = item.schedule_confidence.value
        target.estimated_duration = item.estimated_duration.strip()
        target.requires_immediate_attention = item.requires_immediate_attention
        target.clarification_question = item.clarification_question


def _get_active_pending_tasks(db: Session, owner_id: int) -> list[Task]:
    """Retrieve one user's non-completed tasks ordered by current AI rank."""
    stmt = (
        select(Task)
        .where(
            Task.owner_id == owner_id,
            Task.status != TaskStatus.COMPLETED.value,
        )
        .order_by(Task.ai_order.asc().nulls_last(), Task.id.asc())
    )
    return list(db.scalars(stmt).all())


def _compact_active_orders(db: Session, owner_id: int) -> None:
    """Re-number remaining active tasks sequentially (1..N) without calling Gemini."""
    active = _get_active_pending_tasks(db, owner_id)
    for idx, item in enumerate(active, start=1):
        item.ai_order = idx


def _has_material_text_change(task: Task, updates: dict) -> bool:
    """Return True only when user-provided title or additional context changed."""
    if "title" in updates and updates["title"] != task.title:
        return True
    if "description" in updates:
        next_desc = (updates["description"] or "").strip() or None
        curr_desc = (task.description or "").strip() or None
        if next_desc != curr_desc:
            return True
    return False


def create_task(db: Session, payload: TaskCreate, owner_id: int) -> Task:
    """Analyze and rank the current user's tasks, then persist the new task."""
    existing_pending = _get_active_pending_tasks(db, owner_id)
    clean_desc = (payload.description or "").strip() or None

    analysis = analyze_new_task(
        title=payload.title,
        description=clean_desc,
        existing_pending_tasks=existing_pending,
    )

    task = Task(
        owner_id=owner_id,
        title=payload.title,
        description=clean_desc,
        status=TaskStatus.PENDING.value,
        category=analysis.category.value,
        priority=analysis.priority.value,
        priority_reason=analysis.priority_reason.strip(),
        suggested_due_date=analysis.suggested_due_date,
        suggested_schedule_block=analysis.suggested_schedule_block.value,
        schedule_confidence=analysis.schedule_confidence.value,
        estimated_duration=analysis.estimated_duration.strip(),
        requires_immediate_attention=analysis.requires_immediate_attention,
        clarification_question=analysis.clarification_question,
    )

    try:
        db.add(task)
        db.flush()

        all_pending = [*existing_pending, task]
        if len(all_pending) == 1:
            task.ai_order = 1
        else:
            ranking = generate_recommended_task_order(
                all_pending,
                changed_task_id=task.id,
            )
            _apply_global_ranking(all_pending, ranking)

        db.commit()
        db.refresh(task)
        return task
    except Exception:
        db.rollback()
        raise


def get_tasks(
    db: Session,
    owner_id: int,
    category: TaskCategory | None = None,
    priority: TaskPriority | None = None,
    status: TaskStatus | None = None,
) -> list[Task]:
    """Return tasks ordered by active AI execution rank first, then completed tasks."""
    stmt = select(Task).where(Task.owner_id == owner_id)

    if category is not None:
        stmt = stmt.where(Task.category == category.value)
    if priority is not None:
        stmt = stmt.where(Task.priority == priority.value)
    if status is not None:
        stmt = stmt.where(Task.status == status.value)

    is_completed_last = case(
        (Task.status == TaskStatus.COMPLETED.value, 1),
        else_=0,
    )
    stmt = stmt.order_by(
        is_completed_last.asc(),
        Task.ai_order.asc().nulls_last(),
        Task.updated_at.desc(),
    )
    return list(db.scalars(stmt).all())


def get_task_by_id(db: Session, task_id: int, owner_id: int) -> Task | None:
    """Fetch a task only when it belongs to the requesting user."""
    stmt = select(Task).where(Task.id == task_id, Task.owner_id == owner_id)
    return db.scalar(stmt)


def update_task(
    db: Session,
    task: Task,
    payload: TaskUpdate,
    owner_id: int,
) -> Task:
    """Update a task and re-rank only the current user's tasks."""
    updates = payload.model_dump(exclude_unset=True)
    material_change = _has_material_text_change(task, updates)

    try:
        if material_change:
            next_title = updates.get("title", task.title)
            next_desc = (
                (updates["description"] or "").strip() or None
                if "description" in updates
                else task.description
            )
            other_pending = [
                t for t in _get_active_pending_tasks(db, owner_id) if t.id != task.id
            ]

            analysis = reevaluate_updated_task(
                title=next_title,
                description=next_desc,
                existing_pending_tasks=other_pending,
            )
            task.title = next_title
            task.description = next_desc
            _apply_single_analysis(task, analysis)

        if "status" in updates and updates["status"] is not None:
            raw_status = updates["status"]
            next_status = raw_status.value if hasattr(raw_status, "value") else raw_status
            task.status = next_status
            if next_status == TaskStatus.COMPLETED.value:
                task.ai_order = None

        db.flush()

        if material_change and task.status != TaskStatus.COMPLETED.value:
            other_pending = [
                t for t in _get_active_pending_tasks(db, owner_id) if t.id != task.id
            ]
            all_pending = [*other_pending, task]
            if len(all_pending) == 1:
                task.ai_order = 1
            else:
                ranking = generate_recommended_task_order(
                    all_pending,
                    changed_task_id=task.id,
                )
                _apply_global_ranking(all_pending, ranking)
        elif not material_change and "status" in updates:
            if task.status == TaskStatus.COMPLETED.value:
                _compact_active_orders(db, owner_id)
            elif task.ai_order is None:
                active = _get_active_pending_tasks(db, owner_id)
                max_order = max((t.ai_order or 0 for t in active if t.id != task.id), default=0)
                task.ai_order = max_order + 1

        db.commit()
        db.refresh(task)
        return task
    except SQLAlchemyError:
        db.rollback()
        raise
    except Exception:
        db.rollback()
        raise


def reprioritize_pending_tasks(db: Session, owner_id: int) -> list[Task]:
    """Explicitly run Gemini comparison across one user's active tasks."""
    pending = _get_active_pending_tasks(db, owner_id)
    if not pending:
        return []

    try:
        ranking = generate_recommended_task_order(pending)
        _apply_global_ranking(pending, ranking)
        db.commit()
        return get_tasks(db, owner_id)
    except Exception:
        db.rollback()
        raise


def delete_task(db: Session, task: Task, owner_id: int) -> None:
    """Delete a task permanently and compact that user's execution ranks."""
    try:
        db.delete(task)
        db.flush()
        _compact_active_orders(db, owner_id)
        db.commit()
    except SQLAlchemyError:
        db.rollback()
        raise
